/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from '@google/genai';

const MODEL_FALLBACK_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
] as const;

const POLISH_TYPE_DESCRIPTIONS: Record<string, string> = {
  polish: '文风润色雕琢：使辞藻更为典雅、古韵流转或文笔生动，保持叙事连贯。',
  grammar: '语病错字纠谬：检视错别字、病句、前后矛盾或用词不当之处并加以修正。',
  expand: '段落意境深化与扩写：丰富场景细节、心理描写或氛围渲染，增加画面感。',
  condense: '文墨提炼精简：删繁就简，去除赘字废话，加快情节节奏，令笔力更遒劲。',
  rhyme: '诗词声律与意象检视：检查韵律平仄、对仗美感与古典意象契合度。',
  markdown: 'Markdown 格式排版优化：将文字按古典小说标准整理为规范的 Markdown 标题、对话、引用与破折号。',
};

const VALID_ANNOUNCEMENT_CATEGORIES = new Set([
  'notice',
  'activity',
  'update',
  'maintenance',
]);

export interface AiHandlerResult {
  status: number;
  body: Record<string, unknown>;
}



function createAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
}

function isModelUnavailableError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('not found') ||
    lower.includes('404') ||
    lower.includes('is not supported') ||
    lower.includes('unsupported model') ||
    lower.includes('unknown model') ||
    (lower.includes('model') && lower.includes('invalid'))
  );
}

function shouldRetryNextModel(err: unknown): boolean {
  if (isModelUnavailableError(err)) return true;
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted')
  );
}

function classifyAiError(err: unknown, defaultErrorMsg: string): {
  status: number;
  code: string;
  error: string;
} {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();

  if (lower.includes('api key') || lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('401') || lower.includes('403')) {
    return {
      status: 503,
      code: 'INVALID_API_KEY',
      error: 'GEMINI_API_KEY 校验未通过或权限不足，请检查服务端环境变量配置',
    };
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      error: 'Gemini 模型调用频次达到上限，请稍后再试',
    };
  }
  if (isModelUnavailableError(err)) {
    return {
      status: 502,
      code: 'MODEL_UNAVAILABLE',
      error: '当前预设的 Gemini 模型队列均暂不可用，请稍后再试',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    error: defaultErrorMsg,
  };
}

async function generateWithFallback(
  ai: GoogleGenAI,
  buildParams: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  let lastError: unknown;

  for (let i = 0; i < MODEL_FALLBACK_CHAIN.length; i += 1) {
    const model = MODEL_FALLBACK_CHAIN[i];
    try {
      return await ai.models.generateContent(buildParams(model));
    } catch (err) {
      lastError = err;
      const hasNext = i < MODEL_FALLBACK_CHAIN.length - 1;
      if (hasNext && shouldRetryNextModel(err)) {
        console.warn(`Gemini model "${model}" failed, falling back to "${MODEL_FALLBACK_CHAIN[i + 1]}".`);
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

/**
 * 1. AI Author Polish & Assistant
 */
export async function handleAiPolish(rawBody: unknown): Promise<AiHandlerResult> {
  const body = asRecord(rawBody);
  const text = typeof body.text === 'string' ? body.text : '';
  const promptType = typeof body.promptType === 'string' ? body.promptType : 'polish';
  const customInstruction =
    typeof body.customInstruction === 'string' ? body.customInstruction.slice(0, 1000) : '';

  if (!text.trim()) {
    return {
      status: 400,
      body: { code: 'BAD_REQUEST', error: '必须提供待审阅润色的正文字段' },
    };
  }

  if (text.length > 30000) {
    return {
      status: 400,
      body: { code: 'PAYLOAD_TOO_LARGE', error: '单次润色文本长度不能超过 30,000 字' },
    };
  }

  const ai = createAiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        code: 'MISSING_API_KEY',
        error: '服务端未配置 GEMINI_API_KEY，请联系管理员补充环境变量',
      },
    };
  }

  try {
    const targetDesc = POLISH_TYPE_DESCRIPTIONS[promptType] || POLISH_TYPE_DESCRIPTIONS.polish;

    const systemPrompt = `你是一位精通中国古典文学、网络小说创作与当代出版标准的金牌总编辑。
任务目标：针对创作者选中的小说文字进行专业审校与润色。
要求：
1. 恪守原意与情节基调，在此基础上提升文学美感或表达准确度。
2. 必须给出完整的替换建议（suggestedText）以及简明扼要的修改理由（explanation）。
3. 严格以 JSON 格式输出，不得包含外部 markdown 标记。`;

    const userPrompt = `【任务类型】：${targetDesc}
${customInstruction ? `【特殊指示】：${customInstruction}\n` : ''}
【原始选中文本】：
${text}

请进行审阅润色，输出 JSON，包含 suggestedText 和 explanation。`;

    const response = await generateWithFallback(ai, (model) => ({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedText: {
              type: Type.STRING,
              description: '润色修正后的正文内容',
            },
            explanation: {
              type: Type.STRING,
              description: '改动说明与推敲理由',
            },
          },
          required: ['suggestedText', 'explanation'],
        },
      },
    }));

    let result: { suggestedText?: string; explanation?: string } = {};
    try {
      result = JSON.parse(response.text || '{}') as {
        suggestedText?: string;
        explanation?: string;
      };
    } catch {
      result = {
        suggestedText: response.text?.trim() || text,
        explanation: '已完成润色推敲。',
      };
    }

    return {
      status: 200,
      body: {
        originalText: text,
        suggestedText: result.suggestedText || text,
        explanation: result.explanation || '修饰行文节奏，增强遣词韵味。',
      },
    };
  } catch (err: unknown) {
    console.error('Gemini polish error:', err);
    const classified = classifyAiError(err, 'AI 翰林修撰服务繁忙，请稍后重试');
    return {
      status: classified.status,
      body: {
        code: classified.code,
        error: classified.error,
      },
    };
  }
}

/**
 * 2. AI Announcement Generator
 */
export async function handleAiAnnouncement(rawBody: unknown): Promise<AiHandlerResult> {
  const body = asRecord(rawBody);
  const focusPoints = typeof body.focusPoints === 'string' ? body.focusPoints : '';
  const customNotes =
    typeof body.customNotes === 'string' ? body.customNotes.slice(0, 1000) : '';

  if (!focusPoints.trim()) {
    return {
      status: 400,
      body: { code: 'BAD_REQUEST', error: '请告知 AI 本次公告的核心要点' },
    };
  }

  if (focusPoints.length > 5000) {
    return {
      status: 400,
      body: { code: 'PAYLOAD_TOO_LARGE', error: '公告要点长度不能超过 5,000 字' },
    };
  }

  const ai = createAiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        code: 'MISSING_API_KEY',
        error: '服务端未配置 GEMINI_API_KEY，请联系管理员补充环境变量',
      },
    };
  }

  try {
    const systemPrompt = `你是古风网文与文人雅集平台「墨香阁」的最高掌印司撰官。
任务：根据给出的要点，撰写一份气势典雅、条理严谨、文墨气息浓郁的官方全站公告。
要求：
1. title: 必须带有古风墨韵的标题（如【墨香要闻】、【掌印令】、【文墨纪事】等前缀）。
2. content: 正文结构分明，包含致墨客雅士前言、具体细则/更新要点清单、结语祝词。
3. category: 依据要点内容判定其最适分类，严格限制为以下四者之一：'notice'（要闻常设）、'activity'（文墨活动）、'update'（系统更新）、'maintenance'（修缮维护）。
4. 严格输出合法 JSON。`;

    const userPrompt = `【公告核心要点】：
${focusPoints}
${customNotes ? `【补充要求】：${customNotes}` : ''}`;

    const response = await generateWithFallback(ai, (model) => ({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: '带有文墨典雅风格的公告标题',
            },
            content: {
              type: Type.STRING,
              description: '完整的公告正文内容，支持换行与条目',
            },
            category: {
              type: Type.STRING,
              description: 'notice | activity | update | maintenance',
            },
          },
          required: ['title', 'content', 'category'],
        },
      },
    }));

    let parsed: { title?: string; content?: string; category?: string } = {};
    try {
      parsed = JSON.parse(response.text || '{}') as {
        title?: string;
        content?: string;
        category?: string;
      };
    } catch {
      parsed = {
        title: '【墨香要闻】墨香阁官方纪事通告',
        content: response.text?.trim() || focusPoints,
        category: 'notice',
      };
    }

    return {
      status: 200,
      body: {
        title: parsed.title || '【墨香要闻】墨香阁官方纪事通告',
        content: parsed.content || focusPoints,
        category:
          parsed.category && VALID_ANNOUNCEMENT_CATEGORIES.has(parsed.category)
            ? parsed.category
            : 'notice',
      },
    };
  } catch (err: unknown) {
    console.error('Gemini announcement error:', err);
    const classified = classifyAiError(err, 'AI 撰拟公告文告服务繁忙，请稍后重试');
    return {
      status: classified.status,
      body: {
        code: classified.code,
        error: classified.error,
      },
    };
  }
}

/**
 * 3. AI Concierge / Assistant Chat
 */
export async function handleAiConcierge(rawBody: unknown): Promise<AiHandlerResult> {
  const body = asRecord(rawBody);
  const queryText = typeof body.query === 'string' ? body.query : '';

  if (!queryText.trim()) {
    return {
      status: 400,
      body: { code: 'BAD_REQUEST', error: 'Query is required' },
    };
  }

  if (queryText.length > 2000) {
    return {
      status: 400,
      body: { code: 'PAYLOAD_TOO_LARGE', error: '单次问询内容不能超过 2,000 字' },
    };
  }

  const ai = createAiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        code: 'MISSING_API_KEY',
        error: '服务端未配置 GEMINI_API_KEY，请联系管理员补充环境变量',
      },
    };
  }

  try {
    const response = await generateWithFallback(ai, (model) => ({
      model,
      contents: queryText,
      config: {
        systemInstruction: `你是「墨香阁」的文墨书童「小童」。
墨香阁是古风网络小说创作与阅读平台，提供字趣墨香体全局矢量字体、左右仿真翻页/上下漫卷阅读器、AES-GCM加密离线书卷、每日点卯签到赚灵石打赏作者（平台零抽成）、文友协作盟约与真实登录设备防护。
回答语气：温文尔雅、知书达礼、富有古风文墨雅趣，同时简明实用。`,
      },
    }));

    return {
      status: 200,
      body: {
        reply: response.text || '小童在此，愿为客官效劳。',
      },
    };
  } catch (err: unknown) {
    console.error('Gemini concierge error:', err);
    const classified = classifyAiError(err, 'AI 书童服务暂不可用，请稍后重试');
    return {
      status: classified.status,
      body: {
        code: classified.code,
        error: classified.error,
        reply: '回禀客官：小童方才神游篇外，请客官稍后再询。',
      },
    };
  }
}

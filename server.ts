/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));

// Server-side Gemini Client with required User-Agent
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// ---------------- API ROUTES ----------------

/**
 * 1. AI Author Polish & Assistant
 * Handles: polish (文风润色), grammar (纠谬审校), expand (段落扩写),
 * condense (精炼提炼), rhyme (意境韵脚), markdown (转排版格式)
 */
app.post('/api/ai/polish', async (req, res) => {
  try {
    const { text, promptType, customInstruction } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: '必须提供待审阅润色的正文字段' });
    }

    const typeDescriptions: Record<string, string> = {
      polish: '文风润色雕琢：使辞藻更为典雅、古韵流转或文笔生动，保持叙事连贯。',
      grammar: '语病错字纠谬：检视错别字、病句、前后矛盾或用词不当之处并加以修正。',
      expand: '段落意境深化与扩写：丰富场景细节、心理描写或氛围渲染，增加画面感。',
      condense: '文墨提炼精简：删繁就简，去除赘字废话，加快情节节奏，令笔力更遒劲。',
      rhyme: '诗词声律与意象检视：检查韵律平仄、对仗美感与古典意象契合度。',
      markdown: 'Markdown 格式排版优化：将文字按古典小说标准整理为规范的 Markdown 标题、对话、引用与破折号。',
    };

    const targetDesc = typeDescriptions[promptType] || typeDescriptions.polish;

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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    });

    const result = JSON.parse(response.text || '{}');
    return res.json({
      originalText: text,
      suggestedText: result.suggestedText || text,
      explanation: result.explanation || '修饰行文节奏，增强遣词韵味。',
    });
  } catch (err: any) {
    console.error('Gemini polish error:', err);
    return res.status(500).json({
      error: 'AI 翰林修撰服务繁忙，请稍后重试',
      details: err.message,
    });
  }
});

/**
 * 2. AI Announcement Generator
 * Takes user bullet points / keywords, outputs classical title, complete content, and category
 */
app.post('/api/ai/announcement', async (req, res) => {
  try {
    const { focusPoints, customNotes } = req.body;

    if (!focusPoints || typeof focusPoints !== 'string') {
      return res.status(400).json({ error: '请告知 AI 本次公告的核心要点' });
    }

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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    });

    const parsed = JSON.parse(response.text || '{}');
    return res.json({
      title: parsed.title || '【墨香要闻】墨香阁官方纪事通告',
      content: parsed.content || focusPoints,
      category: ['notice', 'activity', 'update', 'maintenance'].includes(parsed.category)
        ? parsed.category
        : 'notice',
    });
  } catch (err: any) {
    console.error('Gemini announcement error:', err);
    return res.status(500).json({
      error: 'AI 撰拟公告文告服务繁忙，请稍后重试',
      details: err.message,
    });
  }
});

/**
 * 3. AI Concierge / Assistant Chat
 */
app.post('/api/ai/concierge', async (req, res) => {
  try {
    const { query, history } = req.body;
    if (!query) return res.status(400).json({ error: 'Query is required' });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: query,
      config: {
        systemInstruction: `你是「墨香阁」的文墨书童「小童」。
墨香阁是古风网络小说创作与阅读平台，提供字趣墨香体全局矢量字体、左右仿真翻页/上下漫卷阅读器、AES-GCM加密离线书卷、每日点卯签到赚灵石打赏作者（平台零抽成）、文友协作盟约与真实登录设备防护。
回答语气：温文尔雅、知书达礼、富有古风文墨雅趣，同时简明实用。`,
      },
    });

    return res.json({
      reply: response.text || '小童在此，愿为客官效劳。',
    });
  } catch (err: any) {
    console.error('Gemini concierge error:', err);
    return res.json({
      reply: '回禀客官：小童方才神游篇外，请客官稍后再询。',
    });
  }
});

// ---------------- VITE SERVER & STATIC SERVE ----------------

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // Dev: Mount Vite middlewares for HMR / instant updates
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Prod: Serve built assets
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`[墨香阁] Full-Stack Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});

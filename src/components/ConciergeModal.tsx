/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Compass,
  X,
  Send,
  Sparkles,
  HelpCircle,
  Gem,
  Feather,
  ShieldCheck,
  Type,
  Mail,
  ChevronRight,
  BookOpen,
  Loader2,
} from 'lucide-react';

interface ConciergeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: string) => void;
}

interface FAQItem {
  tag: string;
  q: string;
  a: string;
  actionText?: string;
  actionTab?: string;
}

export const ConciergeModal: React.FC<ConciergeModalProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
}) => {
  const [messages, setMessages] = useState<Array<{ sender: 'ai' | 'user'; text: string; actionText?: string; actionTab?: string }>>([
    {
      sender: 'ai',
      text: '客官安好！在下墨香小童。无论是典籍寻踪、文墨排版、灵石签到，亦或入驻著书与版权密文保护，皆可向在下垂询。',
    },
  ]);
  const [inputVal, setInputVal] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  const faqs: FAQItem[] = [
    {
      tag: '签到',
      q: '如何每日点卯签到并获取灵石钻石？',
      a: '点击右上角“点卯签到”印章，连续签到 1-7 天，每日奉赠 1 至 4 颗灵石。灵石可用于向作者倾囊打赏（平台零抽成全额到账）。',
    },
    {
      tag: '著书',
      q: '如何申请入驻“墨香翰林”开卷著书？',
      a: '前往“墨香翰林”专区提交笔名、申请初衷与作品样章。经掌印司审批通过后，即刻开启著书工作台与章节发布权限！',
      actionText: '前往墨香翰林',
      actionTab: 'author-studio',
    },
    {
      tag: '字体',
      q: '字趣墨香体与全局字体引擎如何使用？',
      a: '在左侧边栏或阅读器设置中，点击“字体”图标，即可秒级平滑注入“字趣墨香体”、“仿宋雅楷”等古风字库，全站界面与阅读器平滑响应，防闪烁记忆。',
    },
    {
      tag: '安全',
      q: '离线章节的 AES-GCM 原生加密安全吗？',
      a: '墨香阁采用 Web Crypto 原生 256 位 AES-GCM 算法，在将正文写入本地 IndexedDB 之前即完成高强度硬件加速加密，离线断网无忧，版权固若金汤。',
    },
    {
      tag: '掌印',
      q: '如何联系墨香阁最高掌印司？',
      a: '最高特权监察信箱为 zhoyi.lee@gmail.com。若有作品举报、商业合作或版权申诉，亦可使用“私人来信”递交书札。',
    },
  ];

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputVal.trim() || isReplying) return;

    const userText = inputVal.trim();
    setMessages((prev) => [...prev, { sender: 'user', text: userText }]);
    setInputVal('');
    setIsReplying(true);

    // Classical AI Concierge smart response
    setTimeout(() => {
      let reply = '回禀客官：小童已将您的问询记入文录。';
      let actionText: string | undefined = undefined;
      let actionTab: string | undefined = undefined;
      const lower = userText.toLowerCase();

      if (lower.includes('签到') || lower.includes('灵石') || lower.includes('钻石')) {
        reply = '回禀客官：墨香阁推行“勤读有益”之风。每日在侧边栏或顶部点击签到，连签可提升至每日 4 颗灵石！灵石可用于给心仪作者打赏雅资。';
      } else if (lower.includes('作者') || lower.includes('著书') || lower.includes('写书') || lower.includes('发表')) {
        reply = '回禀客官：客官若有意登阁挥毫，可移步「墨香翰林」递交文人卷宗与作品样章，最高掌印司审阅通过后即可开卷连载！';
        actionText = '前往墨香翰林';
        actionTab = 'author-studio';
      } else if (lower.includes('字体') || lower.includes('墨香体')) {
        reply = '回禀客官：墨香阁全站标配独创的「字趣墨香体」，并支持仿宋雅楷、仓颉古隶等。无论在侧栏还是阅读器中，皆可秒级响应切换。';
      } else if (lower.includes('离线') || lower.includes('下载') || lower.includes('加密')) {
        reply = '回禀客官：在阅读器顶栏轻触下载印标，即可启动 AES-GCM 256 硬件级加密离线存储，断网亦可在我的书架随时续读。';
      } else if (lower.includes('管理员') || lower.includes('后台') || lower.includes('邮箱')) {
        reply = '回禀客官：本阁最高掌印邮箱为 zhoyi.lee@gmail.com，执掌入驻审批与文法监察。';
      } else {
        reply = `客官所询「${userText.slice(0, 15)}...」，小童已恭谨记下。若有急件，亦可浏览下方常见文墨札记，或通过飞鸽传书向掌印司呈递。`;
      }

      setMessages((prev) => [...prev, { sender: 'ai', text: reply, actionText, actionTab }]);
      setIsReplying(false);
    }, 400);
  };

  const handleSelectFaq = (faq: FAQItem) => {
    setMessages((prev) => [
      ...prev,
      { sender: 'user', text: faq.q },
      { sender: 'ai', text: faq.a, actionText: faq.actionText, actionTab: faq.actionTab },
    ]);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Modal Overlay / Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Modal Container with Spring Physics */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="relative w-full max-w-xl h-[580px] max-h-[88vh] flex flex-col bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/30 rounded-2xl shadow-2xl overflow-hidden font-serif z-10"
          >
            {/* Header with Seal */}
            <div className="px-5 py-4 border-b border-[#E2DDD0] dark:border-[#2E343B] bg-gradient-to-r from-[#9B2C2C] to-[#802222] text-[#F8F5EC] flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center font-bold text-lg shadow-xs">
                  策
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-wider">
                    智能客服 · 墨香小童
                  </h3>
                  <p className="text-[10px] text-white/80">
                    翰林雅问 · 答疑解惑 · 文墨指引
                  </p>
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.1, rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="关闭"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Message thread */}
              <div className="space-y-3">
                {messages.map((m, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 350, damping: 26 }}
                    className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed ${
                        m.sender === 'user'
                          ? 'bg-[#9B2C2C] text-white rounded-br-xs shadow-xs'
                          : 'bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-[#2C2C2C] dark:text-[#E2DFD8] rounded-bl-xs shadow-2xs'
                      }`}
                    >
                      {m.sender === 'ai' && (
                        <div className="flex items-center space-x-1.5 mb-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#9B2C2C]" />
                          <span className="text-[10px] text-[#9B2C2C] dark:text-[#E05D5D] font-bold">
                            墨香小童
                          </span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{m.text}</p>
                      {m.actionTab && m.actionText && (
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => {
                            onNavigateTab(m.actionTab!);
                            onClose();
                          }}
                          className="mt-2.5 inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#9B2C2C] text-white text-[11px] font-bold hover:bg-[#822020] transition-colors cursor-pointer shadow-xs"
                        >
                          <span>{m.actionText}</span>
                          <ChevronRight className="w-3 h-3" />
                        </motion.button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Quick FAQ Section */}
              <div className="pt-3 border-t border-[#E2DDD0]/70 dark:border-[#2E343B]/70 space-y-2">
                <span className="text-[11px] font-bold text-[#6B655C] dark:text-[#9BA2AA] flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#9B2C2C]" />
                  <span>常问文墨札记：</span>
                </span>
                <div className="flex flex-col space-y-1.5">
                  {faqs.map((faq, i) => (
                    <motion.button
                      key={i}
                      whileHover={{ scale: 1.01, x: 2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleSelectFaq(faq)}
                      className="text-left px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-[#9B2C2C]/10 border border-[#E2DDD0]/60 dark:border-[#2E343B]/60 text-xs text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center justify-between cursor-pointer group transition-colors"
                    >
                      <div className="flex items-center space-x-2 truncate mr-2">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] shrink-0 font-bold">
                          {faq.tag}
                        </span>
                        <span className="truncate">{faq.q}</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#6B655C] group-hover:text-[#9B2C2C] shrink-0 transition-colors" />
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>

            {/* Input Bar */}
            <form
              onSubmit={handleSend}
              className="p-3 border-t border-[#E2DDD0] dark:border-[#2E343B] bg-[#F2EFE5] dark:bg-[#141619] flex items-center space-x-2 shrink-0"
            >
              <input
                type="text"
                placeholder="请书写您想了解的墨香阁功能或问题..."
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8F5EC] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] placeholder:text-[#6B655C]/60"
              />
              <motion.button
                type="submit"
                whileHover={isReplying || !inputVal.trim() ? {} : { scale: 1.04 }}
                whileTap={isReplying || !inputVal.trim() ? {} : { scale: 0.94 }}
                disabled={!inputVal.trim() || isReplying}
                className="px-4 py-2.5 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif flex items-center space-x-1.5 shadow-xs cursor-pointer disabled:opacity-40"
              >
                {isReplying ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                    <span>思忖中...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>递呈</span>
                  </>
                )}
              </motion.button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

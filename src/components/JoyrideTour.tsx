/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Joyride, Step, STATUS, EVENTS, TooltipRenderProps } from 'react-joyride';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Sparkles, ArrowRight, ArrowLeft, Check, X } from 'lucide-react';

interface JoyrideTourProps {
  run: boolean;
  onFinish: () => void;
}

// Custom Classical Xuan Paper Tooltip Component
const ClassicalTooltip: React.FC<TooltipRenderProps> = ({
  continuous,
  index,
  isLastStep,
  step,
  backProps,
  primaryProps,
  skipProps,
  tooltipProps,
}) => {
  return (
    <motion.div
      {...(tooltipProps as any)}
      initial={{ opacity: 0, scale: 0.92, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 8 }}
      transition={{ type: 'spring', stiffness: 350, damping: 28 }}
      className="max-w-sm w-80 sm:w-96 p-5 rounded-2xl bg-[#F8F5EC] dark:bg-[#1A1E24] border-2 border-[#9B2C2C]/40 dark:border-[#9B2C2C]/60 text-[#2C2C2C] dark:text-[#E2DFD8] shadow-2xl font-serif select-none relative z-[9999]"
      style={{
        boxShadow: '0 20px 40px -15px rgba(0,0,0,0.3), 0 0 0 1px rgba(155, 44, 44, 0.1)',
      }}
    >
      {/* Classical Corner Ornament */}
      <div className="absolute top-2 right-2 text-[#9B2C2C]/30 text-xs select-none">
        ❖
      </div>

      {/* Header with Step Counter */}
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
        <div className="flex items-center space-x-1.5">
          <span className="w-5 h-5 rounded-full bg-[#9B2C2C] text-white text-[10px] flex items-center justify-center font-bold font-mono">
            {index + 1}
          </span>
          <span className="text-xs font-bold tracking-wider text-[#9B2C2C] dark:text-[#E05D5D]">
            墨香新客引路 ({index + 1}/4)
          </span>
        </div>
        <button
          {...skipProps}
          className="text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#9B2C2C] dark:hover:text-[#E05D5D] transition-colors cursor-pointer flex items-center space-x-1"
        >
          <span>跳过指引</span>
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body Content */}
      <div className="text-xs sm:text-sm leading-relaxed mb-4 text-[#2C2C2C] dark:text-[#E2DFD8]">
        {step.content}
      </div>

      {/* Bottom Action Controls */}
      <div className="flex items-center justify-between pt-2 border-t border-[#E2DDD0]/70 dark:border-[#2E343B]/70">
        <div>
          {index > 0 && (
            <button
              {...backProps}
              className="px-3 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-all cursor-pointer inline-flex items-center space-x-1"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>上一步</span>
            </button>
          )}
        </div>

        <div className="flex items-center space-x-2">
          {continuous && (
            <button
              {...primaryProps}
              className="px-4 py-1.5 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-bold shadow-md transition-all cursor-pointer inline-flex items-center space-x-1"
            >
              <span>{isLastStep ? '完成指引 · 入阁体验' : '下一步'}</span>
              {isLastStep ? <Check className="w-3.5 h-3.5 ml-0.5" /> : <ArrowRight className="w-3.5 h-3.5 ml-0.5" />}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export const JoyrideTour: React.FC<JoyrideTourProps> = ({ run, onFinish }) => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();

  // 4-Step Guided Path Matching Requirements
  const steps: Step[] = [
    {
      target: '#tour-navigation',
      content: (
        <div className="space-y-1.5">
          <h4 className="font-bold text-[#9B2C2C] dark:text-[#E05D5D] text-sm">
            ✦ 藏书楼与我的书架
          </h4>
          <p className="text-xs text-[#6B655C] dark:text-[#B5B0A4] leading-relaxed">
            左侧导航栏（手机端底部拇指黄金区）汇聚「藏书楼」与「我的书架」。可随时浏览全站原创小说、体验无网 AES-GCM 离线加密存储与字符级进度记忆。
          </p>
        </div>
      ),
      placement: 'right',
    },
    {
      target: '#tour-font',
      content: (
        <div className="space-y-1.5">
          <h4 className="font-bold text-[#9B2C2C] dark:text-[#E05D5D] text-sm">
            ✦ 字趣墨香体 · 全局字体引擎
          </h4>
          <p className="text-xs text-[#6B655C] dark:text-[#B5B0A4] leading-relaxed">
            墨香阁独创全局字体引擎。主打「字趣墨香体」，亦可切换「仿宋雅楷」、「仓颉古隶」等，全站界面与阅读器秒级平滑响应，温润护眼。
          </p>
        </div>
      ),
      placement: 'top',
    },
    {
      target: '#tour-checkin',
      content: (
        <div className="space-y-1.5">
          <h4 className="font-bold text-[#9B2C2C] dark:text-[#E05D5D] text-sm">
            ✦ 每日点卯 · 签到领钻
          </h4>
          <p className="text-xs text-[#6B655C] dark:text-[#B5B0A4] leading-relaxed">
            连续点卯签到 1-7 天，每日奉送 1 至 4 颗灵石钻石！灵石可用于为喜爱的原创作者倾囊打赏（平台 0 抽成 100% 直达作者账户）。
          </p>
        </div>
      ),
      placement: 'bottom',
    },
    {
      target: '#tour-profile',
      content: (
        <div className="space-y-1.5">
          <h4 className="font-bold text-[#9B2C2C] dark:text-[#E05D5D] text-sm">
            ✦ 个人文轩 · 隐私与备份
          </h4>
          <p className="text-xs text-[#6B655C] dark:text-[#B5B0A4] leading-relaxed">
            管理您的墨客名籍、隐私权限（开启匿名阅读与评论）、一键导入导出书架 JSON 卷宗，或一键申请成为墨香翰林创作者开卷著书！
          </p>
        </div>
      ),
      placement: 'right',
    },
  ];

  const handleJoyrideEvent = (data: any) => {
    const { status, type } = data;
    if (status === STATUS.FINISHED || status === STATUS.SKIPPED || type === EVENTS.TOUR_END) {
      if (user) {
        localStorage.setItem(`moxiang_guide_seen_${user.uid}`, 'true');
      }
      onFinish();
    }
  };

  return (
    <Joyride
      steps={steps}
      run={run}
      continuous
      tooltipComponent={ClassicalTooltip}
      onEvent={handleJoyrideEvent}
      options={{
        showProgress: true,
        skipBeacon: true,
        primaryColor: '#9B2C2C',
        zIndex: 10000,
      }}
      styles={{
        overlay: {
          backgroundColor: 'rgba(0, 0, 0, 0.45)',
        },
      }}
    />
  );
};

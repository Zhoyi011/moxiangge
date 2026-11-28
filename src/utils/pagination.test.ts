/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateVirtualPages, findPageIndexByOffset } from './paginationCalculator';
import { getDiamondsForDay } from '../services/db';

test('Check-in diamonds streak algorithm matches specification', () => {
  // Days 1-2: 1 diamond
  assert.equal(getDiamondsForDay(1), 1);
  assert.equal(getDiamondsForDay(2), 1);
  // Days 3-4: 2 diamonds
  assert.equal(getDiamondsForDay(3), 2);
  assert.equal(getDiamondsForDay(4), 2);
  // Days 5-6: 3 diamonds
  assert.equal(getDiamondsForDay(5), 3);
  assert.equal(getDiamondsForDay(6), 3);
  // Days 7+: 4 diamonds
  assert.equal(getDiamondsForDay(7), 4);
  assert.equal(getDiamondsForDay(10), 4);
  assert.equal(getDiamondsForDay(30), 4);
});

test('Virtual pagination calculator computes pages and character offsets accurately', () => {
  const sampleChapter = `　　秋雨连绵，将终南山脚下的青石板路浸得乌黑透亮。破庙的屋檐断断续续滴着水珠，在积水的泥坑里砸出一圈圈清冷的涟漪。
　　许清砚抖了抖满是补丁的长衫，将怀中护得严严实实的油纸包取出。纸包里是一方古旧的端砚，乃是祖上传下的唯一物件。
　　“天下修士皆修剑气、吐纳灵机，唯我许氏一脉，独以墨意通幽。”
　　他盘膝坐于神像前的干草堆上，取出一节残墨，就着残瓦接来的雨水，缓缓研磨。墨香四溢之时，那神像底下的青石残碑上，竟有一缕极淡的金光顺着墨香徐徐腾起。`;

  const config = {
    containerWidth: 800,
    containerHeight: 600,
    fontSize: 18,
    lineHeight: 1.95,
    letterSpacing: 0.04,
  };

  const pages = calculateVirtualPages(sampleChapter, config);
  assert.ok(pages.length >= 1, 'Should produce at least one virtual page');
  assert.equal(pages[0].pageIndex, 0);
  assert.equal(pages[0].startOffset, 0);
  assert.ok(pages[pages.length - 1].endOffset > 0);

  // Offset navigation lookup
  const midOffset = Math.floor(sampleChapter.length / 2);
  const foundPage = findPageIndexByOffset(pages, midOffset);
  assert.ok(foundPage >= 0 && foundPage < pages.length);
  assert.equal(findPageIndexByOffset(pages, 0), 0);
});

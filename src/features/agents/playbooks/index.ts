import xiaohongshu from './xiaohongshu.js';
import douyin from './douyin.js';
import kuaishou from './kuaishou.js';
import type { Playbook } from '../campaign/types.js';
export const playbooks: Record<string, Playbook> = { xiaohongshu, douyin, kuaishou };

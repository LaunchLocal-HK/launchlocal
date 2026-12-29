import xiaohongshu from './xiaohongshu.ts';
import douyin from './douyin.ts';
import kuaishou from './kuaishou.ts';
import type { Playbook } from '../campaign/types.ts';
export const playbooks: Record<string, Playbook> = { xiaohongshu, douyin, kuaishou };

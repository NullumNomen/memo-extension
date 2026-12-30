export type MemoMode = 'edit' | 'preview';

export interface Memo {
  id: string;
  pageUrl: string;
  text: string;
  color: string;
  x: number;
  y: number;
  mode: MemoMode;
  width?: number;
  height?: number;
  collapsed?: boolean;
  hidden?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export type MemoChanges = Partial<Omit<Memo, 'id'>>;

/** Sent by the popup to find out whether the content script runs in a tab. */
export const PING = 'memo:ping';

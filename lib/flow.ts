import { cookies } from 'next/headers';

// Which design a member sees. Classic is the launch design; A and B are the next-iteration flows.
export type Flow = 'classic' | 'a' | 'b';
export const FLOW_COOKIE = 'lsb_flow';

export async function getFlow(): Promise<Flow> {
  const v = (await cookies()).get(FLOW_COOKIE)?.value;
  return v === 'a' || v === 'b' ? v : 'classic';
}

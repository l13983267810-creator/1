import type { Tables } from '../supabase/types';

export type ChatRoomType = Tables<'chat_rooms'>;
export type ChatRoom = ChatRoomType;
export type Message = Tables<'messages'>;

export interface User {
  id: string;
  name: string;
}

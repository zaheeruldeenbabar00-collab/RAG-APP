export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type PersonalityOption = {
  id: string;
  label: string;
  prompt: string;
};

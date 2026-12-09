export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
};

export interface EmailSender {
  send(message: OutgoingEmail): Promise<void>;
}

export type PushPreferences = { orders: boolean; offers: boolean };

export type CampaignSummary = {
  code: string;
  done: boolean;
  delivered: number;
  failed: number;
};

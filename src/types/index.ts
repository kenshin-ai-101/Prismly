/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 CanvasProject、UserInfo、CanvasNodeData（含 originalWidth/Height）、AccountDrawerTab 等核心类型
 * [POS]: types 模块的类型契约层，被 services/store/pages 共同消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export interface CanvasProject {
  id: string;
  name: string;
  description: string;
  coverUrls: string[];
  coverType: number;
  updatedAt: string;
  createdAt: string;
}

export interface TemplateUserTag {
  id: string;
  name: string;
}

/** SOURCE: zr — 用户模板审核态 */
export const TEMPLATE_STATUS = {
  DRAFT: 0,
  PENDING: 1,
  REJECTED: 2,
  PUBLISHED: 3,
} as const;

export interface TemplateItem {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  coverUrls: string[];
  categoryTagIds: string[];
  userTags: TemplateUserTag[];
  tags?: string[];
  importCount?: number;
  ownerName?: string;
  ownerAvatar?: string;
  /** 0 私有 / 1 灵感广场（SOURCE: wn.list type） */
  type?: number;
  /** SOURCE: zr DRAFT/PENDING/REJECTED/PUBLISHED */
  status?: number;
  remark?: string;
  updatedAt?: string;
}

export interface TemplateTag {
  id: string;
  name: string;
}

export interface QuickStartItem {
  id: string;
  title: string;
  cover: string;
  coverType: number;
  type: number;
  function?: string;
  content?: string;
  images?: string[];
}

export interface EcommerceTool {
  seed: string;
  title: string;
  description: string;
  image: string;
  guideImage: string;
}

export type NodeKind = 'imageNode' | 'videoNode' | 'textNode' | 'groupNode';

export type CanvasTool = 'select' | 'hand' | 'annotation';

import type { NodeGenerateSettings } from '@/types/canvasModels';

export interface CanvasNodeComplianceRecord {
  assetId: string;
  asset_url: string;
  status: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface CanvasNodeData extends Record<string, unknown> {
  type: 'image' | 'video' | 'text' | 'group';
  label: string;
  prompt?: string;
  imageUrl?: string;
  videoUrl?: string;
  width?: number;
  height?: number;
  /** 原站 originalWidth/Height — 媒体天然像素，显示宽高由 Ra 缩放 */
  originalWidth?: number;
  originalHeight?: number;
  nodeStatus?: 'input' | 'inputted' | 'output' | 'outputted';
  /** COS 直传进行中（原站 isFileUploading） */
  isUploading?: boolean;
  uploadProgress?: number;
  /** Seedance2.0 素材合规校验记录（原站 compliance[]） */
  compliance?: CanvasNodeComplianceRecord[];
  /** 当前轮询中的素材 URL（原站 complianceCheckingUrl） */
  complianceCheckingUrl?: string;
  /** 节点生成参数（模型/宽高比/分辨率/画质/张数） */
  genSettings?: NodeGenerateSettings;
  /** 异步生成/工具任务进行中（UI 层） */
  isGenerating?: boolean;
  /** 原站 element.status — Processing/Success/Failed/Pending */
  status?: number;
  /** 原站 element.tasks — M2 轮询写回 */
  tasks?: import('@/types/task').ElementTaskRef[];
  /** 生成失败文案（zq overlay / tasks[0].error） */
  error?: string;
  /** 原站 API element 完整快照，供 batch 写回 round-trip（tmpData/sources/rotation 等） */
  apiElement?: Record<string, unknown>;
}

/** 素材库条目，对齐原站 _3 列表项 */
export interface LibraryAsset {
  id: string;
  name: string;
  type: 'image' | 'video';
  url: string;
  tag?: string;
  ownerName?: string;
  ownerAvatar?: string;
  updatedAt: string;
  /** 个人素材是否已共享到团队 */
  isTeamShared?: boolean;
  /** 团队素材是否由当前用户共享 */
  isMine?: boolean;
}

export interface LibraryAssetTag {
  label: string;
  value: string;
}

export interface AgentToolCall {
  id: string;
  function: {
    name: string;
    arguments: string;
  };
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'api';
  content: string;
  createdAt: number;
  toolCalls?: AgentToolCall[];
  assistantRecordId?: string;
  tasks?: Array<{ id?: string; type?: number; status: number }>;
  messageType?: 0 | 100 | 200 | 300;
  error?: string;
  /** 用户消息携带的画布标注快照（SOURCE: f1e send） */
  annotations?: import('@/types/annotation').CanvasAnnotation[];
  /** SOURCE: upstream user record.data.images[{url}] */
  data?: { images?: Array<{ url: string }> };
}

export interface ChatSession {
  id: string;
  name: string;
  createdAt: number;
  canvasId?: string;
}

export interface UserInfo {
  id: string;
  nickname: string;
  username: string;
  avatar: string;
  level: number;
  levelName: string;
  score: number;
  personalScore: number;
  teamScore: number;
  expiringScore7Days: number;
  teamId: string | null;
  /** 1=管理员 2=成员，仅 teamId 存在时有效（SOURCE: $a/LP） */
  teamRole?: 1 | 2;
  /** 团队订阅态：active/expired/disabled/dissolved（SOURCE: dC/DO/RO） */
  teamStatusView?: 'active' | 'expired' | 'disabled' | 'dissolved' | null;
  memberExpireAt: string | null;
  /** 个人素材库默认目录，原站 gu 上传依赖 */
  defaultFolderId?: string;
}

export interface CreditStatus {
  in_team: boolean;
  credit_preference: 1 | 2;
}

export interface SubscriptionPackage {
  id: string;
  name: string;
  banner_description: string;
  price: number;
  original_price: number;
  duration_days: number;
  type: 0 | 1;
  level: number;
  recommend: 0 | 1;
  monthly_credits: number;
  features: string[];
}

export interface CreditConsumptionRecord {
  id: string;
  member_name: string;
  member_account: string;
  created_at: string;
  member_role: string;
  consume_type: string;
  credit_scope: string;
  package_name: string;
  amount: number;
}

/** 个人积分流水（SOURCE: $P /credit/transactions；amount 正=入账 负=出账） */
export interface CreditTransactionRecord {
  id: string;
  user_id?: string;
  scope?: string;
  detail: string;
  time: string;
  amount: number;
  package_id?: string | null;
  package_name?: string;
  type?: string;
}

/** 积分卡包卡片（SOURCE: $P /credit/packages · FP） */
export interface CreditPackageRecord {
  id: string;
  user_id?: string;
  scope?: 'personal' | 'team' | string;
  credit_scope_name: string;
  purchase_name: string;
  source_text?: string;
  total_credit: number;
  remaining_credit: number;
  status: 'active' | 'pending' | 'used_up' | 'expired' | 'returned' | string;
  status_text?: string;
  effect_start_time?: string;
  create_time?: string;
  expired_time?: string | null;
  order_id?: string | null;
}

/** 团队配额包（SOURCE: YF/getOverview） */
export interface TeamCreditPackage {
  package_id: string;
  credit_scope: string;
  credit_scope_name: string;
  package_name: string;
  total_quota: number;
  team_available_quota: number;
  member_allocated_quota: number;
  member_available_quota?: number;
  effective_end_at: string;
  purchased_at: string;
}

/** 团队成员（SOURCE: BF/listMembers） */
export interface TeamMember {
  id: string;
  user_id: string;
  role: 1 | 2;
  real_name: string;
  remaining_credit: number;
  quota_detail_count: number;
  nickname?: string;
  avatar?: string;
  username?: string;
  phone?: string;
  email?: string;
  joinedAt?: string;
}

export interface TeamOverview {
  team: {
    name: string;
    avatar: string;
    max_members: number;
    seats: number;
    team_status_view: 'active' | 'expired' | 'disabled' | 'dissolved';
  };
  subscribe: { billing_cycle: number; seats: number; expire_at: string | null };
  admin_profile: { avatar: string; nickname: string; username: string };
  admin_self_preference: 1 | 2;
  credit_summary: {
    balance: number;
    available_quota: number;
    member_allocated_quota: number;
    packages: TeamCreditPackage[];
  };
  member_summary: { total_members: number };
}

export interface MyTeamInfo {
  team: {
    name: string;
    avatar: string;
    team_status_view: string;
    max_members: number;
    seats: number;
  };
  admin_profile: { avatar: string; nickname: string; username: string };
  my_role: 1 | 2;
  credit_preference: 1 | 2;
  my_packages: TeamCreditPackage[];
  remaining_credit: number;
  subscribe: { expire_at: string | null };
}

export interface TeamTransaction {
  id: string;
  team_id: string;
  record_type: number;
  record_type_name: string;
  member_id: string;
  member_name: string;
  package_id: string;
  package_name: string;
  amount: number;
  operator_name: string;
  created_at: string;
}

export type TeamManageTab =
  | 'account-overview'
  | 'member-management'
  | 'consumption-records'
  | 'team-quota-pool'
  | 'allocation-recycle-records'
  | 'dissolve-team';

/** 链接/账号邀请创建结果（SOURCE: fC/sendInvitation） */
export interface TeamInvitationResult {
  invite_code: string;
  id?: string;
  expires_at?: string;
}

/** 邀请详情（SOURCE: hme/getInviteDetail） */
export interface TeamInviteDetail {
  invite_code: string;
  team_name: string;
  inviter_nickname?: string;
  admin_nickname?: string;
  inviterNickname?: string;
  adminNickname?: string;
  admin_email?: string;
  remark?: string;
  expires_at?: string;
  type?: 'link' | 'account';
}

/** 邀请列表项 */
export interface TeamInvitation {
  id: string;
  invite_code: string;
  type: 'link' | 'account';
  remark: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  target_account?: string | null;
  target_nickname?: string;
  created_at: string;
  expires_at: string;
}

/** 团队版定价计划项（SOURCE: Jg/getPricing） */
export interface TeamPricingPlan {
  price_per_seat: number;
  original_price_per_seat: number;
  credits_per_seat: number;
  banner_description: string;
  benefit_groups?: Array<{
    sort: number;
    items: Array<{ sort: number; enabled: boolean; label: string }>;
  }>;
}

export interface TeamPricing {
  min_seats: number;
  max_seats: number;
  monthly: TeamPricingPlan;
  annual: TeamPricingPlan;
}

export interface TeamSubscribeOrderResult {
  order_id: string;
  payment_url?: string;
  qr_code_url?: string;
  total_price: number;
}

export interface TeamOrderStatus {
  order_id: string;
  status: number;
  kind: 'place' | 'renew';
  team_id: string | null;
}

export type AccountDrawerTab =
  | 'profile'
  | 'my-credit-package'
  | 'my-orders'
  | 'credit-pack-addon';

export interface User {
  id: string;
  displayName?: string;
  pictureUrl?: string;
  nickname?: string;
  paypayId?: string;
  mbti?: string;
  birthday?: string;
  phone?: string;
  emergencyContact?: string;
  allergies?: string;
  medications?: string;
  medicalHistory?: string;
  dislikedFoods?: string;
  favoriteFoods?: string;
  happyThings?: string;
  dislikedThings?: string;
  strengths?: string;
  weaknesses?: string;
  favoritePlaces?: string;
  dislikedPlaces?: string;
  prefectureCode?: string;
  prefectureName?: string;
  municipalityCode?: string;
  municipalityName?: string;
  agreedAt?: number;
  lastLoginAt?: number;
  createdAt?: number;
  updatedAt?: number;
  isSystemAdmin?: boolean;
  clockTheme?: string;
  clockType?: "digital" | "analog";
  goal?: string;
  calendarMode?: "grid" | "timeline";
  timelineMode?: "list" | "columns";
  dailyAgendaMode?: "list" | "timeline";
  splitRatio?: number; // 希望ワリカン率 (0〜100, デフォルト 50)
  [key: string]: any;
}

export interface Todo {
  id: string;
  title: string;
  note?: string;
  date?: string;
  dateMode?: "due" | "on";
  steps?: TodoStep[];
  isCompleted: boolean;
  type: "personal" | "couple";
  isPrivate?: boolean; // 自分専用フラグ（true: 作成者本人のみに表示、デフォルト/未設定: false = 相手にも見える）
  groupId: string;
  uid: string; // 作成者
  createdAt: number;
  updatedAt: number;
  isRecurring?: boolean;
  recurrenceId?: string;
}

export interface TodoStep {
  id: string;
  title: string;
  isCompleted: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Wishlist {
  id: string;
  title: string;
  note?: string;
  isAchieved: boolean;
  type: "personal" | "couple";
  groupId: string;
  uid: string;
  createdAt: number;
  updatedAt: number;
  urgency?: number;
  season?: ("spring" | "summer" | "autumn" | "winter")[];
}

export interface Group {
  id: string;
  name: string;
  type: "todo" | "wishlist" | "anniversary";
  uid: string; // 作成者（2人の場合は共有だが管理上）
  createdAt: number;
}

export interface Anniversary {
  id: string;
  title: string;
  date: string; // "MM-DD"
  note?: string;
  uid: string;
  createdAt: number;
  updatedAt: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  isAllDay: boolean;
  startDate: string; // "YYYY-MM-DD"
  startTime?: string; // "HH:MM"
  endDate: string; // "YYYY-MM-DD"
  endTime?: string; // "HH:MM"
  note?: string;
  link?: string;
  type: "personal" | "couple";
  isPrivate?: boolean; // 自分専用フラグ（true: 作成者本人のみに表示、デフォルト/未設定: false = 相手にも見える）
  uid: string; // 作成者
  createdAt: number;
  updatedAt: number;
  isRecurring?: boolean;
  recurrenceId?: string;
}

export interface DailyStatus {
  id: string;
  uid: string;
  date: string; // "YYYY-MM-DD"
  mood: number; // 1 to 5
  health: number; // 1 to 5
  comment: string;
  partnerComment?: string;
  commentReactions?: { [emoji: string]: string[] };
  partnerCommentReactions?: { [emoji: string]: string[] };
  commentReactionOrder?: string[];
  partnerCommentReactionOrder?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Album {
  id: string;
  name: string;
  uid: string;
  createdAt: number;
  updatedAt: number;
  prefectureCode?: string;
  prefectureName?: string;
  municipalityCode?: string;
  municipalityName?: string;
  dateMode?: "single" | "range";
  startDate?: string;
  endDate?: string;
  showOnHome?: boolean;
  includeInDailyPhoto?: boolean;
}

export interface Photo {
  id: string;
  albumId: string;
  url: string;
  uid: string;
  createdAt: number;
  takenAt?: number;
  latitude?: number;
  longitude?: number;
  favoriteUids?: string[];
}

export interface Prefecture {
  code: number;
  name: string;
}

export interface Municipality {
  code: string;
  name: string;
  prefCode: string;
}

export interface InvestmentSimulation {
  id: string; // 通常は uid
  uid: string;
  annualRate: number; // 想定年利 (%)
  startAge: number; // 開始年齢 (例: 26)
  startYear: number; // 開始年 (例: 2024)
  endAge: number; // 終了年齢 (例: 80)
  endYear: number; // 終了年 (例: 2078)
  investments: { [age: string]: number }; // 年齢ごとの投資額 (年齢の文字列 -> 金額)
  createdAt: number;
  updatedAt: number;
}

export interface NotificationSetting {
  id: string; // uid (ユーザーID)
  uid: string;
  morningEnabled: boolean; // 朝の通知メッセージ有効フラグ
  morningTime: string; // 朝の通知時間 (例: "08:00")
  nightEnabled?: boolean; // 夜のお休み通知メッセージ有効フラグ
  nightTime?: string; // 夜のお休み通知時間 (例: "22:00")
  eventReminderEnabled: boolean; // イベント前通知有効フラグ
  eventReminderMinutes: number[]; // 何分前か (0〜60) の配列
  dailyStatusEnabled?: boolean; // パートナーの今日のひとこと通知を受け取るか
  dailyStatusCommentEnabled?: boolean; // 自分のひとことへのパートナーのコメント通知を受け取るか
  createdAt: number;
  updatedAt: number;
}

export interface SettlementEvent {
  id: string;
  name: string; // イベント名
  isSettled: boolean; // 清算完了フラグ
  settlementMode?: "even" | "my" | "partner"; // 清算方式モード (均等, 自分の希望, 相手の希望)
  settledRatio?: number; // 清算時の自分の負担割合 (%)
  proofUrl?: string; // 清算証明画像 (PayPay送金画面等) のURL
  proofFileName?: string; // 証明画像ファイル名
  proofUploadedAt?: number; // 証明画像アップロード日時
  uid: string; // 作成者
  createdAt: number;
  updatedAt: number;
  prefectureCode?: string;
  prefectureName?: string;
  municipalityCode?: string;
  municipalityName?: string;
  dateMode?: "single" | "range";
  startDate?: string;
  endDate?: string;
}

export interface SettlementItem {
  id: string;
  eventId: string; // 属するイベントID
  title: string; // 項目名
  amount: number; // 金額
  type: "expense" | "income"; // 支払 | 収入
  payerUid: string; // 支払った/収入を得たユーザー
  uid: string; // 登録者
  date: string; // 支払日 ("YYYY-MM-DD")
  time: string; // 支払時間 ("HH:MM")
  receiptUrl?: string; // 領収書ダウンロードURL
  receiptFileName?: string; // 領収書ファイル名
  receiptFileType?: string; // 領収書ファイル種別 ("image/*" | "application/pdf")
  createdAt: number;
  updatedAt: number;
}

export interface PropertyPreference {
  id: string; // ドキュメントID (uid)
  uid: string; // ユーザーID
  areaMemo?: string; // 希望エリアのメモ
  rentMin: number; // 賃料下限 (0: 下限なし)
  rentMax: number; // 賃料上限 (999: 上限なし)
  includeCommonFee: number; // 管理費・共益費込み
  noKeyMoney: number; // 礼金なし
  noDeposit: number; // 敷金・保証金なし
  roomLayouts: string[]; // 希望の間取り
  buildingTypes: string[]; // 希望の建物種別
  structures: string[]; // 希望の構造
  stationWalkMin: number; // 駅徒歩 (999: 指定なし)
  areaMin: number; // 専有面積下限
  areaMax: number; // 専有面積上限
  buildingAgeMax: number; // 築年数 (999: 指定なし)
  directions: string[]; // 希望の方位

  // 1. 冷暖房
  airConditioning: number; // エアコン付き
  floorHeating: number; // 床暖房
  keroseneHeating: number; // 灯油暖房
  gasHeating: number; // ガス暖房

  // 2. 収納
  underfloorStorage: number; // 床下収納
  shoesBox: number; // シューズボックス
  trunkRoom: number; // トランクルーム
  walkInCloset: number; // ウォークインクローゼット

  // 3. セキュリティ
  autoLock: number; // オートロック
  caretaker: number; // 管理人有り
  tvIntercom: number; // TVモニタ付きインタホン
  securityCamera: number; // 防犯カメラ
  securityCompany: number; // セキュリティ会社加入済

  // 4. 建物設備
  parkingAvailable: number; // 駐車場あり
  parkingTwoOrMore: number; // 駐車場2台以上
  onSiteParking: number; // 敷地内駐車場
  bicycleParking: number; // 駐輪場あり
  motorcycleParking: number; // バイク置場あり
  elevator: number; // エレベーター
  deliveryBox: number; // 宅配ボックス
  onSiteGarbage: number; // 敷地内ゴミ置場
  balcony: number; // バルコニー付
  roofBalcony: number; // ルーフバルコニー付
  privateGarden: number; // 専用庭
  cityGas: number; // 都市ガス
  lpg: number; // プロパンガス
  barrierFree: number; // バリアフリー

  // 5. その他
  designers: number; // デザイナーズ物件
  itExplanation: number; // IT重説対応物件
  condominiumRental: number; // 分譲賃貸
  noGuarantor: number; // 保証人不要
  towerMansion: number; // タワーマンション
  renovated: number; // リフォーム済み
  renovation: number; // リノベーション物件

  // 6. 入居条件
  immediateOccupancy: number; // 即入居可
  womenOnly: number; // 女性限定
  elderlyWelcomed: number; // 高齢者歓迎
  lgbtFriendly: number; // LGBTフレンドリー
  petNegotiable: number; // ペット相談可
  instrumentNegotiable: number; // 楽器相談可
  officeUse: number; // 事務所利用可
  roomShare: number; // ルームシェア可
  customizable: number; // カスタマイズ可
  diy: number; // DIY可
  noFixedTerm: number; // 定期借家を含まない

  // 7. お得条件
  freeRent: number; // フリーレント
  tokuyuRent: number; // 特定優良賃貸住宅

  // 8. 表示情報
  todayNew: number; // 本日の新着物件
  recentNew: number; // 新着（2-7日前）
  videoAttached: number; // 物件動画・スライドショー付き
  panoramaAttached: number; // パノラマ付き
  floorPlanAttached: number; // 間取り図付き
  photoAttached: number; // 写真付き

  // 9. 位置
  firstFloor: number; // 1階の物件
  secondFloorOrAbove: number; // 2階以上
  topFloor: number; // 最上階
  cornerRoom: number; // 角部屋
  southFacing: number; // 南向き

  // 10. キッチン
  gasStove: number; // ガスコンロ対応
  ihStove: number; // IHコンロ
  twoOrMoreStoves: number; // コンロ2口以上
  allElectric: number; // オール電化
  systemKitchen: number; // システムキッチン
  counterKitchen: number; // カウンターキッチン

  // 11. バス・トイレ
  bathToiletSeparate: number; // バス・トイレ別
  washlet: number; // 温水洗浄便座
  bathroomDryer: number; // 浴室乾燥機
  reheatingBath: number; // 追い焚き風呂
  showerRoom: number; // シャワールーム

  // 12. テレビ・通信
  internetConnected: number; // インターネット接続可
  bsAntenna: number; // BSアンテナ
  csAntenna: number; // CSアンテナ
  cableTv: number; // ケーブルテレビ
  internetFree: number; // インターネット無料

  // 13. 室内設備
  indoorLaundry: number; // 室内洗濯機置場
  independentWashroom: number; // 洗面所独立
  flooring: number; // フローリング
  maisonette: number; // メゾネット
  loft: number; // ロフト
  soundproof: number; // 防音室
  basement: number; // 地下室
  furnished: number; // 家具付
  appliancesAttached: number; // 家電付

  createdAt?: number;
  updatedAt?: number;
}

// ==========================================
// 家計簿機能用データ型定義
// ==========================================

export interface BudgetCategory {
  id: string; // 例: "fixed", "variable", "income"
  name: string; // 例: "固定費", "変動費", "収入"
}

export interface BudgetType {
  id: string; // 例: "rent", "food"
  categoryId: string; // 親カテゴリのID
  name: string; // 例: "マンション", "生活費"
}

export interface BudgetMasterData {
  categories: BudgetCategory[];
  types: BudgetType[];
}

export interface DefaultBudget {
  id: string;
  coupleKey: string; // 共通キー (uid1_uid2 など)
  uid: string; // 対象者 (たぴ / まい)
  month?: number; // 廃止 (互換用)
  category: string; // 区分ID ("fixed", "variable", "income")
  type: string; // 種別ID
  name: string; // 項目名
  amount: number; // 金額
  memo?: string; // 備考
  splitType?: "ratio" | "amount"; // 負担・配分の指定方式 ("ratio": 割合% [デフォルト], "amount": 金額円)
  splitRatio?: number; // 負担割合（支払者・対象者の負担率 %、0〜100、デフォルト50）
  splitAmount?: number; // 負担金額（支払者・対象者の負担・配分額 円、splitType === "amount" の場合に使用）
  createdAt: number;
  updatedAt: number;
}

export interface ActualBudget {
  id: string;
  coupleKey: string; // 共通キー
  uid: string; // 対象者
  year: number; // 年 (例: 2026)
  month: number; // 月 (1〜12)
  date?: string; // 日付 (例: "YYYY-MM-DD")
  category: string; // 区分ID
  type: string; // 種別ID
  name: string; // 項目名
  amount: number; // 金額
  memo?: string; // 備考
  splitType?: "ratio" | "amount"; // 負担・配分の指定方式 ("ratio": 割合% [デフォルト], "amount": 金額円)
  splitRatio?: number; // 負担割合（支払者・対象者の負担率 %、0〜100、デフォルト50）
  splitAmount?: number; // 負担金額（支払者・対象者の負担・配分額 円、splitType === "amount" の場合に使用）
  proofUrl?: string; // 領収書等のエビデンスファイルURL
  proofFileName?: string; // ファイル名
  proofFileType?: string; // ファイル種別 ("image" | "pdf")
  createdAt: number;
  updatedAt: number;
}

export interface MonthlyBudget {
  id: string;
  coupleKey: string; // 共通キー
  uid: string; // 対象者
  year: number; // 年 (例: 2026)
  month: number; // 月 (1〜12)
  category: string; // 区分ID
  type: string; // 種別ID
  name: string; // 項目名
  amount: number; // 金額
  memo?: string; // 備考
  splitType?: "ratio" | "amount"; // 負担・配分の指定方式 ("ratio": 割合% [デフォルト], "amount": 金額円)
  splitRatio?: number; // 負担割合（支払者・対象者の負担率 %、0〜100、デフォルト50）
  splitAmount?: number; // 負担金額（支払者・対象者の負担・配分額 円、splitType === "amount" の場合に使用）
  createdAt: number;
  updatedAt: number;
}

// ==========================================
// メモ機能用データ型定義
// ==========================================

export interface Memo {
  id: string;
  coupleKey: string; // カップル間で共有するためのキー
  title: string; // メモのタイトル
  content: string; // メモの内容
  uid: string; // 作成者のUID
  partnerEditable: boolean; // パートナーの編集を許可するか（デフォルト: true）
  createdAt: number;
  updatedAt: number;
}

export interface BudgetSettlementPayment {
  id: string; // payment_${timestamp}
  installmentNumber: number; // 1回目, 2回目...
  amount: number; // 金額 (円)
  proofUrl: string; // 楽天銀行の振込履歴スクショ画像URL
  proofFileName: string;
  uploadedAt: number;
  uploadedUid: string;
  note?: string; // メモ・備考
}

export interface BudgetSettlementProof {
  id: string; // proof_${coupleKey}_${year}_${month}
  coupleKey: string;
  year: number;
  month: number;
  // 分割払い対応の各送金情報
  payments?: BudgetSettlementPayment[];
  // 単一送金（下位互換性維持用）
  proofUrl?: string;
  proofFileName?: string;
  proofUploadedAt?: number;
  uploadedUid?: string;
}

// ==========================================
// 暮らし機能（ごみカレンダー等）用データ型定義
// ==========================================

export interface GarbageSchedule {
  id: string;
  name: string; // ごみ種別名（例: "可燃ごみ", "プラごみ", "ビン・カン"）
  color: string; // テーマカラーコード (例: "#EF4444")
  icon?: string; // Font Awesome アイコン名 (例: "fa-fire")
  monthType: "every" | "even" | "odd" | "custom"; // 毎月 / 偶数月 / 奇数月 / 指定月
  customMonths?: number[]; // [1, 2, ..., 12] (monthType === 'custom' の場合)
  weekType: "every" | "biweekly" | "nth"; // 毎週 / 隔週(開始日基準) / 第N週
  biweeklyStartDate?: string; // "YYYY-MM-DD" (weekType === 'biweekly' の場合)
  nthWeeks: number[]; // 第N週の配列 [1, 2, 3, 4, 5] (weekType === 'nth' の場合)
  daysOfWeek: number[]; // 曜日の配列 [0, 1, 2, 3, 4, 5, 6] (0: 日曜日 〜 6: 土曜日)
  note?: string; // メモ・出し方注意点
  imageUrl?: string; // ごみの出し方・分別画像のURL
  imageUrls?: string[]; // 複数枚の出し方画像URL
  uid: string; // 作成者UID
  createdAt: number;
  updatedAt: number;
}

// ==========================================
// LINE通知送信ログ用データ型定義
// ==========================================

export interface LineNotificationMessage {
  type: string;
  text?: string;
  originalContentUrl?: string;
  previewImageUrl?: string;
}

export interface LineNotificationLog {
  id: string;
  accountType: "periodic" | "event" | "other"; // "periodic": 定期通知, "event": イベント通知
  accountName: string; // "定期通知公式アカウント" | "イベント通知公式アカウント"
  notificationType: "morning" | "night" | "event_reminder" | "test_morning" | "test_night" | "other";
  notificationTitle: string; // "朝の定期通知" 等
  recipientUid: string; // 送信先CANDY UID
  recipientName: string; // 送信先ニックネーム
  recipientLineId: string; // 送信先LINE ID
  messages: LineNotificationMessage[];
  messageCount: number; // 吹き出し数（月200通上限のカウント単位）
  summary: string; // リスト表示用要約
  details?: Record<string, any>; // 天気、予定リスト、ごみ情報などの詳細
  status: "success" | "error";
  statusCode?: number;
  errorMessage?: string | null;
  sentAt: number; // 送信タイムスタンプ（ミリ秒）
  sentAtFormatted: string; // "yyyy/MM/dd HH:mm:ss"
  yearMonth: string; // "yyyy-MM" (月別集計用)
  date: string; // "yyyy-MM-dd"
}

// ==========================================
// 買い足しリマインド機能用データ型定義
// ==========================================

export interface ReplenishmentCategory {
  id: string;
  name: string; // カテゴリ名（例: "日用品", "キッチン", "バス・洗面"）
  order: number;
  uid: string; // 作成者UID
  createdAt: number;
  updatedAt: number;
}

export interface ReplenishmentItem {
  id: string;
  name: string; // アイテム名（例: "トイレットペーパー"）
  categoryId: string; // カテゴリID
  categoryName?: string; // カテゴリ表示名
  lastPurchasedDate: string; // 前回購入日 ("YYYY-MM-DD")
  cycleDays: number; // 使い切り目安日数（例: 30）
  reminderDaysBefore: number; // 何日前から通知するか（デフォルト: 3）
  notifyEnabled: boolean; // LINE通知対象か（デフォルト: true）
  note?: string; // メモ（置き場所・ブランドなど）
  stockQuantity?: number; // ストック個数（任意）
  uid: string; // 登録者UID
  createdAt: number;
  updatedAt: number;
}





// ==========================================
// エラーログ用データ型定義
// ==========================================

export interface ErrorLog {
  id?: string;
  action: string;
  message: string;
  stack?: string;
  code?: string;
  dataId?: string;
  uid?: string;
  url?: string;
  userAgent?: string;
  createdAt: number;
  createdAtFormatted?: string;
}

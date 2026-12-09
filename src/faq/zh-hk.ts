// The FAQ in Traditional Chinese (Hong Kong) - every question in ./index.ts, keyed by its id (user,
// 2026-12-09: the Chinese lives beside the English, so the two cannot drift; ./__tests__/faq.test.ts
// fails when an English question has no Chinese or a block does not line up).
//
// The 17 questions minty-www already had keep the wording its zh-hk reviewer settled (PR #27,
// review round 2) wherever the English did not change; the 14 new ones and the corrected answers
// (2026-12-08) are drafts for that reviewer. Button and status names stay in English, as the apps
// show them. The roles table's ticks must equal the English table's, row for row.

import type { FaqBlock } from "./index";

export type FaqText = { question: string; body: FaqBlock[] };

const everyone = { CASHIER: true, "SHOP MANAGER": true, ACCOUNTANT: true, ADMIN: true };
const managersUp = { CASHIER: false, "SHOP MANAGER": true, ACCOUNTANT: true, ADMIN: true };
const accountantsUp = { CASHIER: false, "SHOP MANAGER": false, ACCOUNTANT: true, ADMIN: true };

export const FAQ_ZH_HK: Record<string, FaqText> = {
  "not-finished": {
    question: "「今日未埋完數，可以留返聽日做嗎？」",
    body: [
      {
        type: "p",
        text: "可以。Save & Exit 會把當日結算儲存為草稿，在主頁按 Continue Report 便會從你離開的步驟繼續。每個步驟會在你按 Save & Next 或 Save & Exit 時儲存，所以關閉頁面前請先儲存。請先完成那一日的結算，再開始下一日。",
      },
    ],
  },
  "closing-time": {
    question: "「每日都要同一時間埋數嗎？」",
    body: [
      {
        type: "p",
        text: "不用。你的一天何時結束，就何時結算。Minty 會替你選定日期：每份當日報告都是上一次已提交結算的翌日。",
      },
    ],
  },
  "skip-day": {
    question: "「漏做一日埋數，點算好？」",
    body: [
      {
        type: "p",
        text: "Minty 會按日期順序排列，所以漏做的那一日會等着你。你下一次開始的報告就是那一日，期初現金會從前一日結轉過來。逐日補回，就能重回正軌。",
      },
    ],
  },
  "exact-numbers": {
    question: "「每筆數都一定要完全對得上嗎？」",
    body: [
      {
        type: "p",
        text: "每一分錢都重要，但小差額在所難免。如果你點算的金額有短缺或多出，加上簡短原因便可繼續。差額會與當日結算一併保存，並以獨立記錄傳送到 Xero。",
      },
    ],
  },
  "dont-match": {
    question: "「現金數目對不上，應該點做？」",
    body: [
      {
        type: "p",
        text: "Minty 會把預期的現金與你點算的現金並排顯示。請檢查你輸入的銷售、支出和存款。如果仍然對不上，加上原因然後提交。你稍後可以用 Edit Report 重新開啟最近一日的結算。",
      },
    ],
  },
  "change-numbers": {
    question: "「Minty 會不會自動改動我輸入的數字？」",
    body: [
      {
        type: "p",
        text: "不會。Minty 只會把你輸入的數字加起來：把昨日的期末現金結轉為今日的期初結餘，並計算總數。它絕不會更改你輸入的數字，而每次發佈到 Xero 都會連同操作者記錄在報告的 History 內。",
      },
    ],
  },
  "no-receipt": {
    question: "「冇收據可以點做？」",
    body: [
      {
        type: "p",
        text: "每項支出都需要一張收據：相片或 PDF（JPEG、PNG、HEIC 或 PDF，最大 10 MB）。如果紙本收據遺失了，請附上任何能證明該筆支出的文件，例如供應商的發票，或一張已簽署的字條，寫明買了甚麼、金額多少和日期。",
      },
    ],
  },
  "same-day-upload": {
    question: "「收據一定要當日上載嗎？」",
    body: [
      {
        type: "p",
        text: "每項支出在新增時就要附上收據，沒有收據的支出不能儲存。如果之後需要更換收據：當日結算仍是草稿時，在 Expenses 步驟修改該項支出；最近一日已提交的結算，使用 Edit Report；較早的日子，打開該日的報告並使用 Edit Details。",
      },
    ],
  },
  "something-off": {
    question: "「有現金差額，會有甚麼影響？」",
    body: [
      {
        type: "p",
        text: "不會有問題。差額不是錯誤，而是一項記錄。Minty 要求填寫原因，是為了讓你和你的會計師看到發生了甚麼事。",
      },
    ],
  },
  "one-closing-a-day": {
    question: "「一日可以埋多過一次數嗎？」",
    body: [
      {
        type: "p",
        text: "不可以。一份報告涵蓋一間店舖的一整日。如果有幾個人處理錢櫃，他們都是在同一份當日報告上工作：團隊中任何人都可以繼續該份草稿。如果兩個人儲存同一個步驟，Minty 會告訴後儲存的那位是誰先儲存了。",
      },
    ],
  },
  "fix-a-day": {
    question: "「埋數時填錯資料，可以修改嗎？」",
    body: [
      { type: "p", text: "可以。" },
      {
        type: "ul",
        items: [
          { strong: "最近一日的結算", text: "可以用 Edit Report 重新開啟，修改後再次提交。" },
          {
            strong: "較早已提交的日子",
            text: "可以用 Edit Details 修正細節，在該日的報告或其 Opening、Expenses 和 Cash Count 頁面進行：差額的原因、加入現金的來源，以及支出的描述、供應商、科目或收據。金額不能在這裏更改。",
          },
          {
            strong: "誰可以修改",
            text: "收銀員只可修改自己開始的日子；店舖經理、會計師或管理員可以修改任何人的。",
          },
        ],
      },
      { type: "p", text: "如果該日已在 Xero，請再次發佈，讓 Xero 的記錄一致。" },
    ],
  },
  "report-statuses": {
    question: "「報告上的狀態是甚麼意思？」",
    body: [
      {
        type: "ul",
        items: [
          { strong: "Draft：", text: "已開始，尚未提交。" },
          { strong: "Submitted：", text: "當日在 Minty 已完成，但尚未在 Xero。" },
          { strong: "Published：", text: "當日已在 Xero。" },
          { strong: "Updated：", text: "當日在發佈後有改動。請再次發佈，讓 Xero 的記錄一致。" },
          {
            strong: "Publish failed：",
            text: "Xero 未能接收。報告的 History 會列出需要修正的地方。",
          },
        ],
      },
    ],
  },
  "share-with-accountant": {
    question: "「可以分享每日報告給沒有 Minty 帳戶的人嗎？」",
    body: [
      {
        type: "p",
        text: "可以。在已提交日子的報告上按 Share，便可取得唯讀連結，對方無需登入。連結有效期為 30 日，再次分享同一日的報告會重新計算有效期。",
      },
    ],
  },
  "user-permissions": {
    question: "「為甚麼不同用戶在 Minty 看到的功能不一樣？」",
    body: [
      {
        type: "p",
        text: "Minty 按用戶角色設定權限，讓每位團隊成員只看到及操作獲授權的功能。",
      },
      {
        type: "permissions-table",
        permissions: [
          { name: "準備及提交埋數記錄", roles: everyone },
          { name: "查看店舖所有埋數記錄", roles: everyone },
          { name: "編輯或刪除自己開始的埋數記錄", roles: everyone },
          { name: "編輯或刪除任何人的埋數記錄", roles: managersUp },
          { name: "刪除已在 Xero 的埋數記錄", roles: accountantsUp },
          { name: "邀請成員加入 Entity", roles: managersUp },
          { name: "銷售方式及支出代碼設定", roles: accountantsUp },
          { name: "發佈到 Xero", roles: accountantsUp },
          { name: "連接及中斷連接 Xero", roles: accountantsUp },
        ],
      },
    ],
  },

  "payment-request-what": {
    question: "「甚麼是付款申請？」",
    body: [
      {
        type: "p",
        text: "付款申請是 Entity 需要支付的一張供應商賬單：付給誰、金額多少、用途、發票日期和到期日，並附上發票。你可以儲存為草稿或直接發送；發送後會顯示為 Payment Requested，直至記錄付款後變成 Partially Paid 或 Paid。會計師或管理員可以把它退回修改。",
      },
    ],
  },
  "payment-request-files": {
    question: "「付款申請可以附上甚麼檔案？」",
    body: [
      {
        type: "p",
        text: "PDF、JPEG、PNG、HEIC 或 HTML，每個檔案最大 10 MB。不接受試算表。付款申請必須附上發票，才可以發佈到 Xero。",
      },
    ],
  },
  "payment-request-partial": {
    question: "「對方只付了部分賬款，應該怎樣記錄？」",
    body: [
      {
        type: "p",
        text: "使用 Record Payment，輸入已支付的金額，如有銀行存根可一併附上。在餘額記錄之前，付款申請會顯示為 Partially Paid，而 Minty 不會讓付款超過應付金額。付款由會計師或管理員記錄。",
      },
    ],
  },
  "payment-request-wrong": {
    question: "「開錯了付款申請，怎樣取消？」",
    body: [
      {
        type: "p",
        text: "草稿可以直接刪除。已發送的付款申請，請在其選單使用 Void：它會以 Voided 狀態留在列表上，並且不能再修改。已付款或部分付款的申請需由會計師或管理員處理。",
      },
    ],
  },
  "payment-request-xero": {
    question: "「付款申請怎樣傳送到 Xero？」",
    body: [
      {
        type: "p",
        text: "由會計師或管理員發佈付款申請，它會連同附件以賬單形式進入 Xero。再次發佈會更新同一張賬單。付款只在 Minty 記錄；其銀行存根會附加到 Xero 的賬單上。",
      },
    ],
  },

  "xero-optional": {
    question: "「一定要有 Xero 才可以用 Minty 嗎？」",
    body: [
      {
        type: "p",
        text: "不用。設定 Entity 時選擇 Use Minty independently，便可在 Minty 內管理你的科目。你之後可以再連接 Xero，Minty 會協助你把科目與 Xero 對應。",
      },
    ],
  },
  "xero-connect": {
    question: "「怎樣把 Minty 連接到 Xero？」",
    body: [
      {
        type: "ol",
        items: [
          "打開 Entity 的 Settings，進入 Integration。",
          "按 Connect to Xero。",
          "登入 Xero，並為你想連接的組織授權。",
        ],
      },
      {
        type: "p",
        text: "只有會計師或管理員可以連接。請用你自己的 Xero 帳戶登入，電郵地址須與你的 Minty 帳戶相同。一個 Xero 組織只可以連接一個 Entity。",
      },
    ],
  },
  "xero-disconnect": {
    question: "「中斷連接 Xero 會怎樣？」",
    body: [
      {
        type: "p",
        text: "會計師或管理員可以在 Settings 的 Integration 按 Disconnect from Xero。Minty 會保留你的科目和聯絡人，你可以繼續在 Minty 工作，但在重新連接之前，不會有任何資料發佈到 Xero。",
      },
    ],
  },
  "xero-currency": {
    question: "「Entity 的貨幣一定要與 Xero 相同嗎？」",
    body: [
      {
        type: "p",
        text: "是的。連接時，Minty 會檢查你 Xero 組織的基本貨幣。如果與 Entity 的貨幣不同，Minty 不會連接，並會告訴你需要更改甚麼：在 Settings 的 General 設定 Entity 的貨幣，或連接一個使用相同貨幣的組織。連接期間，Entity 的貨幣會被鎖定。",
      },
    ],
  },
  "publish-to-xero": {
    question: "「怎樣把一日的記錄發佈到 Xero？」",
    body: [
      {
        type: "p",
        text: "當日提交後，會計師或管理員可在當日的 Submitted 頁面或 Report History 按 Publish to Xero。Xero 收到後會顯示為 Published。如果顯示 Publish failed，報告的 History 會列出需要修正的地方；修正後再發佈一次。",
      },
    ],
  },
  "export-ledger": {
    question: "「可以將資料匯出至 Xero 或其他會計系統嗎？」",
    body: [
      { type: "p-strong", text: "Minty 會把每個已提交的日子直接發佈至 Xero，包括：" },
      {
        type: "ul",
        items: [
          "加入收銀櫃的現金；",
          "當日銷售，以一張銷售發票記錄；",
          "每項支出，連同收據；",
          "存款；",
          "點算現金時出現的差額。",
        ],
      },
      {
        type: "p",
        text: "如需用於其他系統，可在 Report History 使用 CSV 下載已提交的日子，每次最多一年：Cash Movement Report（日期、科目代碼、金額、描述和參考編號）或 Petty Cash Report（每日的數字連同銷售和支出）。Minty 沒有連接 QuickBooks。",
      },
    ],
  },
  "edit-published": {
    question: "「如果修改了已同步至 Xero 的記錄，會怎樣？」",
    body: [
      {
        type: "p",
        text: "用 Edit Report（最近一日）或 Edit Details（較早的日子）修改。你的改動要在再次發佈後才會傳到 Xero；在此之前，狀態會顯示為 Updated。再次發佈會更新 Xero 內同一批記錄，而不會新增記錄。",
      },
      {
        type: "p",
        text: "刪除已在 Xero 的日子，會一併把其記錄從 Xero 移除，而且只有會計師或管理員可以刪除。如果 Xero 不允許移除某項記錄，Minty 會保留該日，並列出需要先在 Xero 處理的事項。若 Minty 沒有該日的傳送記錄，其在 Xero 的記錄會保留，需要你在 Xero 自行移除。",
      },
    ],
  },

  "more-than-one-shop": {
    question: "「我有多過一間店舖，怎樣分開管理？」",
    body: [
      {
        type: "p",
        text: "在 Minty 把每間店舖設定為一個獨立 Entity。每個 Entity 都有自己的日子、團隊、設定和 Xero 連接，你可以在 Entity 列表中切換。",
      },
    ],
  },
  "invite-team": {
    question: "「怎樣邀請員工加入？」",
    body: [
      {
        type: "p",
        text: "在 Entity 的 Settings 進入 Users，按 Invite。輸入對方的姓名和電郵地址，選擇角色，然後發送邀請。店舖經理、會計師或管理員都可以邀請成員。",
      },
    ],
  },
  "free-trial": {
    question: "「免費試用是怎樣運作的？」",
    body: [
      {
        type: "p",
        text: "每個模組都有 30 日免費試用，無需信用卡。試用期結束而沒有訂閱，該模組便會關閉；管理員可以在 Settings 的 Module & Subscription 訂閱。",
      },
    ],
  },
  "monitoring-shop": {
    question: "「Minty 會不會代我管理店舖？」",
    body: [
      {
        type: "p",
        text: "不會。Minty 不會連接你的收銀機、信用卡機或銀行。它只保存你的團隊輸入的資料，而且只有你邀請加入 Entity 的人才可以看到。",
      },
    ],
  },
  "customer-support": {
    question: "「甚麼情況下應該聯絡客服？」",
    body: [
      {
        type: "p",
        text: "每當數目對不上、畫面的反應與你預期不同，或者你不確定如何設定，都可以聯絡我們。在 Minty 內，按頁面右下角的小貓並選擇 Talk to Minty，或電郵至 hello@dailyminty.com。我們會在一個工作天內回覆。",
      },
    ],
  },
};

// common.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// --- Firebase Configuration ---
// 接続先は、開いているURLで自動的に切り替わる。
//   本番(GitHub Pages: qcda-dev.github.io)       → 本番プロジェクト qcda-quiz-king
//   それ以外(ローカルの Live Server など)          → 開発プロジェクト qcda-quiz-king-dev
// ローカルで本番に接続することはできない(誤操作で本番データを壊さないため)。
const FIREBASE_CONFIGS = {
    prod: {
        apiKey: "AIzaSyDJ-EniGHciDWkbMRVxNIoFWkj_Y0GVHks",
        authDomain: "qcda-quiz-king.firebaseapp.com",
        projectId: "qcda-quiz-king",
        storageBucket: "qcda-quiz-king.firebasestorage.app",
        messagingSenderId: "16513147629",
        appId: "1:16513147629:web:36cd05b90e98ede11f22e4"
    },
    dev: {
        apiKey: "AIzaSyAOdaR_64GnB-8i9a4Zh3dj0Zrh5r2w5do",
        authDomain: "qcda-quiz-king-dev.firebaseapp.com",
        projectId: "qcda-quiz-king-dev",
        storageBucket: "qcda-quiz-king-dev.firebasestorage.app",
        messagingSenderId: "570270872659",
        appId: "1:570270872659:web:0b3d642b191fcdb9c142a6"
    }
};

const PROD_HOSTS = ["qcda-dev.github.io"];
export const APP_ENV = PROD_HOSTS.includes(location.hostname) ? "prod" : "dev";

const app = initializeApp(FIREBASE_CONFIGS[APP_ENV]);
export const db = getFirestore(app);

// 開発環境では、画面の左下に「開発環境」の目印を出す(本番と見分けるため)
if (APP_ENV === "dev") {
    const showDevBadge = () => {
        const badge = document.createElement("div");
        badge.textContent = "開発環境 (" + FIREBASE_CONFIGS.dev.projectId + ")";
        badge.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:9999;padding:4px 10px;border-radius:9999px;background:#dc2626;color:#fff;font-size:12px;font-weight:bold;pointer-events:none;opacity:.9";
        document.body.appendChild(badge);
    };
    if (document.body) showDevBadge();
    else document.addEventListener("DOMContentLoaded", showDevBadge);
}

// --- 共通UI初期化関数 ---
export const initCommonUI = (appName = "みんなで〇〇王！") => {
    // 1. ヘッダーの生成
    const headerContainer = document.getElementById('header-container');
    if (headerContainer) {
        headerContainer.innerHTML = `
            <a href="index.html" id="header-title">${appName}</a>
            <div id="hamburger-icon">
                <div class="bar1"></div><div class="bar2"></div><div class="bar3"></div>
            </div>
            <div id="side-menu">
                <a href="guide.html" target="_blank" class="menu-link">使い方ガイド</a>
                <a href="https://docs.google.com/forms/d/e/1FAIpQLSdlvIr5ehyy3dInl_XTkA5F64H7yFIigL2dzFW0IoXnl8ajdw/viewform?usp=dialog" target="_blank" class="menu-link">お問い合わせ</a>
                <a href="release-notes.html" target="_blank" class="menu-link" style="border-bottom: 2px solid #e5e7eb;">リリースノート</a>
                
                <a href="https://qcda-dev.github.io/HP/" target="_blank" class="menu-link" style="margin-top: 10px; border-bottom: none;">QcDa Projectとは</a>
                <a href="https://qcda-dev.github.io/HP/terms-of-service.html" target="_blank" class="menu-sub-link">利用規約</a>
                <a href="https://qcda-dev.github.io/HP/community-guidelines.html" target="_blank" class="menu-sub-link">コミュニティガイドライン</a>
                
                <span class="menu-ver">ver 1.1.0</span>
            </div>
            <div id="menu-overlay"></div>
        `;

        // ハンバーガーメニューの開閉ロジック
        const hamburger = document.getElementById('hamburger-icon');
        const sideMenu = document.getElementById('side-menu');
        const overlay = document.getElementById('menu-overlay');

        const toggleMenu = () => {
            hamburger.classList.toggle('open');
            sideMenu.classList.toggle('open');
            overlay.classList.toggle('open');
        };

        hamburger.addEventListener('click', toggleMenu);
        overlay.addEventListener('click', toggleMenu);
    }

    // 2. フッターの生成
    const footerContainer = document.getElementById('footer-container');
    if (footerContainer) {
        footerContainer.innerHTML = `
            <div style="margin-bottom: 10px;">
                <a href="https://qcda-dev.github.io/HP/terms-of-service.html" target="_blank">利用規約</a>
                <a href="https://qcda-dev.github.io/HP/community-guidelines.html" target="_blank">コミュニティガイドライン</a>
            </div>
            <div>&copy; 2025 QcDa Project. All Rights Reserved.</div>
        `;
    }
};

// --- ローディング表示ユーティリティ ---
export const showLoading = (message = "処理中...") => {
    let overlay = document.getElementById('loading-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'loading-overlay';
        overlay.innerHTML = `<div class="spinner"></div><div id="loading-msg" style="color:#4b5563; font-weight:bold;">${message}</div>`;
        document.body.appendChild(overlay);
    } else {
        document.getElementById('loading-msg').textContent = message;
        overlay.classList.remove('hidden');
    }
};

export const hideLoading = () => {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) overlay.classList.add('hidden');
};

// --- ユーティリティ ---
// --- ゲームのリセット（終了・中断で共通） ---
// 参加者・回答データを削除し、ゲームを「待機中」に戻す。問題データは残す。
// reason: "finished"(最後まで終了) / "aborted"(途中で中断)。参加者の画面のメッセージに使う。
// 先に game_state を更新してから参加者を削除する(参加者の画面が、削除に気づく前に理由を読めるように)。
export const resetGame = async (projectId, reason = "finished") => {
    await updateDoc(doc(db, "projects", projectId), {
        "game_state.phase": "waiting",
        "game_state.current_question_index": 0,
        "game_state.end_reason": reason
    });
    const [pSnap, aSnap] = await Promise.all([
        getDocs(collection(db, "projects", projectId, "players")),
        getDocs(collection(db, "projects", projectId, "current_answers"))
    ]);
    await Promise.all([...pSnap.docs, ...aSnap.docs].map(d => deleteDoc(d.ref)));
};

// --- シャッフル（フィッシャー–イェーツ法） ---
// 配列を偏りなくランダムに並べ替えた「新しい配列」を返す（元の配列は変えない）。
// ※ array.sort(() => 0.5 - Math.random()) は偏りが出るため使わない。
export const shuffle = (array, random = Math.random) => {
    const a = [...array];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

// --- HTMLエスケープ ---
// プレイヤー名・回答・ニックネームなど、利用者が入力した文字を innerHTML に入れるときは、必ずこれを通す。
// （そのまま入れると、「<」を含む入力で表示が崩れたり、スクリプトを実行されたりする）
// 属性値（value="..." など）に入れるときにも使える。
export const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

// --- 問題文の「〇〇」（主役の名前）の置き換え ---
// マスター問題には「〇〇の「人生で一番古い記憶」は？」のように、主役の名前が入る場所がある。
// 保存されている問題文は変えず、画面に出すときだけ置き換える。
export const STAR_PLACEHOLDER = "〇〇";
export const fillStarName = (text, name) =>
    String(text ?? "").split(STAR_PLACEHOLDER).join(name || STAR_PLACEHOLDER);

// --- ジャンル9（その場検証！）の扱い ---
// 「当日聞くので、事前の回答は不要」な問題。projects.question_genres[index] に
// 問題と同じ順でジャンル番号を保存している（古いプロジェクトには無いので、その場合は通常の問題として扱う）。
export const LIVE_GENRE_ID = 9;
export const LIVE_ANSWER_TEXT = "🎙 本人に聞いてみましょう！";

export const isLiveQuestion = (questionGenres, index) =>
    Array.isArray(questionGenres) && Number(questionGenres[index]) === LIVE_GENRE_ID;

// 採点画面などに出す「正解」の文言を決める
//   回答あり                    → その回答
//   回答なし ＋ ジャンル9        → 🎙 本人に聞いてみましょう！
//   回答なし ＋ 事前回答の記録なし（ぶっつけ本番など） → 🎙 本人に聞いてみましょう！
//   回答なし（空欄で送信された） → （未回答）
export const resolveCorrectAnswer = ({ answers, index, questionGenres }) => {
    const raw = (answers && index >= 0) ? answers[index] : undefined;
    if (typeof raw === "string" && raw.trim() !== "") return raw;
    if (raw === undefined || isLiveQuestion(questionGenres, index)) return LIVE_ANSWER_TEXT;
    return "（未回答）";
};

export const generateProjectCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 16; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
};

export const copyToClipboard = async (text, successMsg = "コピーしました！") => {
    try {
        await navigator.clipboard.writeText(text);
        alert(successMsg);
    } catch (err) {
        // Fallback for older browsers / iframes
        const textArea = document.createElement("textarea");
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            alert(successMsg);
        } catch (e) {
            alert("コピーに失敗しました。手動でコピーしてください。");
        }
        document.body.removeChild(textArea);
    }
};

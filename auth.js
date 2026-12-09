// Cross-Device Account & Elo Sync (Supabase + Auto Token Refresh + Local Fallback)
const AuthService = (() => {
  const SUPABASE_URL = "https://onqrxqlhehxgucciaawq.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_oOEjPSXYoaAifnez6fcWvQ_saD3dXI6";

  const ACCOUNTS_STORAGE_KEY = "eloforge_accounts_v1";
  const SESSION_STORAGE_KEY = "eloforge_active_user_v1";

  const LEET_MAP = {
    "0": "o", "1": "i", "!": "i", "|": "l", "3": "e", "4": "a", "@": "a",
    "5": "s", "$": "s", "7": "t", "+": "t", "8": "b", "9": "g", "6": "g",
    "×": "x", "*": ""
  };

  const HOMOGLYPH_MAP = {
    "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i", "ј": "j", "ѕ": "s",
    "α": "a", "ο": "o", "ρ": "p", "τ": "t", "υ": "u", "ν": "v", "κ": "k", "η": "n", "ι": "i"
  };

  const BLOCKED_TERMS = [
    "fuck", "shit", "bitch", "asshole", "bastard", "dick", "cock", "pussy", "cunt", "whore", "slut",
    "fag", "faggot", "dyke", "retard", "nigger", "nigga", "kike", "spic", "chink", "wetback", "beaner",
    "coon", "tranny", "kill yourself", "kys"
  ];

  const RESERVED_NAMES = ["admin", "administrator", "moderator", "mod", "staff", "eloforge", "system", "support"];

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  const BLOCKED_PATTERNS = BLOCKED_TERMS
    .map((term) => term.toLowerCase().trim())
    .filter(Boolean)
    .map((term) => new RegExp(`(?:^|[^a-z0-9])${escapeRegex(term)}(?:$|[^a-z0-9])`, "i"));

  function normalizeForFilter(input) {
    if (!input || typeof input !== "string") return "";
    let text = input.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    text = text.replace(/./g, (ch) => {
      if (Object.prototype.hasOwnProperty.call(HOMOGLYPH_MAP, ch)) return HOMOGLYPH_MAP[ch];
      if (Object.prototype.hasOwnProperty.call(LEET_MAP, ch)) return LEET_MAP[ch];
      return ch;
    });
    const spaced = text.replace(/[^a-z0-9]+/g, " ").trim();
    const collapsedSpaced = spaced.replace(/([a-z0-9])\1{2,}/g, "$1$1");
    const singleCollapsedSpaced = spaced.replace(/([a-z0-9])\1+/g, "$1");
    const reversed = singleCollapsedSpaced.split(/\s+/).map((w) => w.split("").reverse().join("")).join(" ");
    return `${spaced} ${collapsedSpaced} ${singleCollapsedSpaced} ${reversed}`;
  }

  function containsProfanityOrSlur(rawText) {
    const normalized = normalizeForFilter(rawText);
    if (!normalized) return false;
    return BLOCKED_PATTERNS.some((pattern) => pattern.test(normalized));
  }

  function sanitizeUsername(rawName, fallbackEmail = "") {
    if (typeof rawName === "string" && containsProfanityOrSlur(rawName)) {
      throw new Error("Username contains restricted or inappropriate language.");
    }
    const fallbackBase = (fallbackEmail.split("@")[0] || "Player")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 18) || "Player";
    const safeFallbackBase = containsProfanityOrSlur(fallbackBase) ? "Player" : fallbackBase;
    const fallback = RESERVED_NAMES.includes(safeFallbackBase.toLowerCase())
      ? `${safeFallbackBase}Player`
      : safeFallbackBase;

    if (typeof rawName !== "string") return fallback;
    const cleaned = rawName
      .replace(/<[^>]*>/g, "")
      .replace(/[^\p{L}\p{N}_\-.\s]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 24);

    if (!cleaned) return fallback;
    if (containsProfanityOrSlur(cleaned)) {
      throw new Error("Username contains restricted or inappropriate language.");
    }
    if (RESERVED_NAMES.includes(cleaned.toLowerCase())) {
      throw new Error("That username is reserved.");
    }
    return cleaned;
  }

  function parseValidElo(val) {
    if (val === null || val === undefined || val === "") return null;
    const num = typeof val === "number" ? val : Number(val);
    if (!Number.isFinite(num)) return null;
    return Math.max(100, Math.min(4000, Math.round(num)));
  }

  function clampElo(val, fallback = 1000) {
    const parsed = parseValidElo(val);
    return parsed !== null ? parsed : fallback;
  }

  function hasSupabaseConfig() {
    return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_URL.startsWith("https://"));
  }

  function loadLocalAccounts() {
    try {
      return JSON.parse(localStorage.getItem(ACCOUNTS_STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveLocalAccounts(accounts) {
    try {
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
    } catch {
      // Ignore storage restrictions
    }
  }

  function getActiveSession() {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function setActiveSession(session) {
    try {
      if (session) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage restrictions
    }
  }

  async function hashPassword(password) {
    const enc = new TextEncoder().encode(password);
    const buf = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async function refreshSupabaseSession(session) {
    if (!session || !session.refreshToken || !hasSupabaseConfig()) return null;
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ refresh_token: session.refreshToken })
      });
      if (!res.ok) {
        if (res.status === 400 || res.status === 401) {
          setActiveSession(null);
        }
        return null;
      }
      const data = await res.json();
      if (!data.access_token) return null;

      const updated = {
        ...session,
        token: data.access_token,
        refreshToken: data.refresh_token || session.refreshToken
      };
      setActiveSession(updated);
      return updated;
    } catch {
      return null;
    }
  }

  async function supabaseRequest(path, method = "GET", body = null, token = null, extraHeaders = {}) {
    const headers = {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
      ...extraHeaders
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${SUPABASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : null
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.msg || data.error_description || data.message || "Supabase request failed");
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function authedSupabaseRequest(session, path, method = "GET", body = null, extraHeaders = {}) {
    if (!session || session.mode !== "supabase") return null;
    try {
      return await supabaseRequest(path, method, body, session.token, extraHeaders);
    } catch (err) {
      if ((err.status === 401 || err.status === 403) && session.refreshToken) {
        const refreshed = await refreshSupabaseSession(session);
        if (refreshed) {
          Object.assign(session, refreshed);
          return await supabaseRequest(path, method, body, refreshed.token, extraHeaders);
        }
      }
      throw err;
    }
  }

  async function signUp(email, password, username, startingElo = null) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = sanitizeUsername(username, cleanEmail);
    const localElo = clampElo(
      startingElo !== null ? startingElo : parseInt(localStorage.getItem("eloforge_rating"), 10),
      1000
    );

    if (hasSupabaseConfig()) {
      const authData = await supabaseRequest("/auth/v1/signup", "POST", {
        email: cleanEmail,
        password,
        data: { username: cleanName }
      });

      const userId = authData.user?.id;
      const token = authData.access_token;
      const refreshToken = authData.refresh_token || null;
      const defaultProfile = {
        id: userId,
        username: cleanName,
        elo: localElo,
        solved_drills: [],
        review_queue: [],
        updated_at: new Date().toISOString()
      };

      if (userId) {
        const accounts = loadLocalAccounts();
        accounts[cleanEmail] = {
          userId,
          email: cleanEmail,
          username: cleanName,
          elo: localElo,
          solvedDrills: [],
          reviewQueue: [],
          updatedAt: Date.now()
        };
        saveLocalAccounts(accounts);
      }

      if (userId && token) {
        await supabaseRequest(
          "/rest/v1/chess_profiles",
          "POST",
          defaultProfile,
          token,
          { Prefer: "resolution=merge-duplicates" }
        ).catch((err) => console.warn("Initial cloud profile upsert failed:", err));

        const session = {
          mode: "supabase",
          userId,
          email: cleanEmail,
          username: cleanName,
          token,
          refreshToken
        };
        setActiveSession(session);
        return { session, profile: defaultProfile, needsEmailConfirm: false };
      }

      return { session: null, profile: defaultProfile, needsEmailConfirm: true };
    }

    const accounts = loadLocalAccounts();
    if (accounts[cleanEmail]) {
      throw new Error("An account with this email already exists. Try signing in.");
    }
    const pwHash = await hashPassword(password);
    const profile = {
      email: cleanEmail,
      username: cleanName,
      pwHash,
      elo: localElo,
      solvedDrills: [],
      reviewQueue: [],
      updatedAt: Date.now()
    };
    accounts[cleanEmail] = profile;
    saveLocalAccounts(accounts);

    const session = { mode: "local", email: cleanEmail, username: cleanName };
    setActiveSession(session);
    return { session, profile, needsEmailConfirm: false };
  }

  async function signIn(email, password) {
    const cleanEmail = email.trim().toLowerCase();

    if (hasSupabaseConfig()) {
      const authData = await supabaseRequest("/auth/v1/token?grant_type=password", "POST", {
        email: cleanEmail,
        password
      });

      const userId = authData.user.id;
      const token = authData.access_token;
      const refreshToken = authData.refresh_token || null;
      const rawMetaName = authData.user.user_metadata?.username || cleanEmail.split("@")[0];
      const username = sanitizeUsername(rawMetaName, cleanEmail);

      const rows = await supabaseRequest(
        `/rest/v1/chess_profiles?id=eq.${encodeURIComponent(userId)}&select=*`,
        "GET",
        null,
        token
      ).catch(() => []);

      const accounts = loadLocalAccounts();
      const cachedLocal = accounts[cleanEmail];
      let profile = rows[0];

      if (!profile) {
        const fallbackElo = cachedLocal
          ? clampElo(cachedLocal.elo, 1000)
          : clampElo(parseInt(localStorage.getItem("eloforge_rating"), 10), 1000);
        const localSolved = cachedLocal?.solvedDrills || JSON.parse(localStorage.getItem("eloforge_solved") || "[]");
        const localReview = cachedLocal?.reviewQueue || JSON.parse(localStorage.getItem("eloforge_review") || "[]");

        profile = {
          id: userId,
          username,
          elo: fallbackElo,
          solved_drills: Array.isArray(localSolved) ? localSolved : [],
          review_queue: Array.isArray(localReview) ? localReview : [],
          updated_at: new Date().toISOString()
        };
        await supabaseRequest(
          "/rest/v1/chess_profiles",
          "POST",
          profile,
          token,
          { Prefer: "resolution=merge-duplicates" }
        ).catch((err) => console.warn("Cloud profile create on sign-in failed:", err));
      } else {
        const cloudElo = clampElo(profile.elo, 1000);
        const cachedElo = cachedLocal ? clampElo(cachedLocal.elo, 1000) : cloudElo;
        const resolvedElo = cloudElo === 1000 && cachedElo > 1000 ? cachedElo : cloudElo;
        profile = {
          ...profile,
          username: sanitizeUsername(profile.username, cleanEmail),
          elo: resolvedElo
        };
      }

      accounts[cleanEmail] = {
        ...(cachedLocal || {}),
        userId,
        email: cleanEmail,
        username: profile.username,
        elo: profile.elo,
        solvedDrills: profile.solved_drills || [],
        reviewQueue: profile.review_queue || [],
        updatedAt: Date.now()
      };
      saveLocalAccounts(accounts);

      const session = { mode: "supabase", userId, email: cleanEmail, username: profile.username, token, refreshToken };
      setActiveSession(session);
      return { session, profile, needsEmailConfirm: false };
    }

    const accounts = loadLocalAccounts();
    const acc = accounts[cleanEmail];
    if (!acc) throw new Error("No account found for that email.");
    const pwHash = await hashPassword(password);
    if (acc.pwHash !== pwHash) throw new Error("Incorrect password.");

    const safeUsername = sanitizeUsername(acc.username, cleanEmail);
    const safeElo = clampElo(acc.elo, 1000);
    const session = { mode: "local", email: cleanEmail, username: safeUsername };
    setActiveSession(session);
    return { session, profile: { ...acc, username: safeUsername, elo: safeElo }, needsEmailConfirm: false };
  }

  async function fetchCloudProfile(session) {
    if (!session) return null;
    const accounts = loadLocalAccounts();
    const localCopy = session.email ? accounts[session.email] || null : null;

    if (session.mode === "supabase" && hasSupabaseConfig() && session.userId) {
      const rows = await authedSupabaseRequest(
        session,
        `/rest/v1/chess_profiles?id=eq.${encodeURIComponent(session.userId)}&select=*`,
        "GET"
      ).catch((err) => {
        console.warn("fetchCloudProfile error:", err);
        return null;
      });

      if (Array.isArray(rows) && rows[0]) {
        const safeName = sanitizeUsername(rows[0].username, session.email || "");
        if (safeName !== session.username) {
          session.username = safeName;
          setActiveSession(session);
        }
        const cloudElo = clampElo(rows[0].elo, 1000);
        const localElo = localCopy ? clampElo(localCopy.elo, 1000) : cloudElo;
        const resolvedElo = cloudElo === 1000 && localElo > 1000 ? localElo : cloudElo;

        return {
          ...rows[0],
          username: safeName,
          elo: resolvedElo
        };
      }
    }

    return localCopy;
  }

  async function fetchLeaderboardEntries(session) {
    let rawList = [];

    if (hasSupabaseConfig()) {
      const leaderboardPath = `/rest/v1/chess_profiles?select=id,username,elo&order=elo.desc.nullslast&limit=500`;
      try {
        const rows = session && session.mode === "supabase"
          ? await authedSupabaseRequest(session, leaderboardPath, "GET")
          : await supabaseRequest(leaderboardPath, "GET");

        if (Array.isArray(rows)) {
          rawList = rows.map((r) => {
            const hasBadName = typeof r.username === "string" && containsProfanityOrSlur(r.username);
            const eloVal = parseValidElo(r.elo);
            return {
              id: r.id || "",
              username: hasBadName ? "" : (r.username ? sanitizeUsername(r.username, "") : ""),
              elo: eloVal !== null ? eloVal : ""
            };
          });
        }
      } catch (err) {
        console.warn("Supabase leaderboard query fallback:", err);
      }
    }

    if (rawList.length === 0) {
      const accounts = loadLocalAccounts();
      rawList = Object.values(accounts).map((acc, idx) => {
        const hasBadName = typeof acc.username === "string" && containsProfanityOrSlur(acc.username);
        const eloVal = parseValidElo(acc.elo);
        return {
          id: acc.email || `local_${idx}`,
          username: hasBadName ? "" : (acc.username ? sanitizeUsername(acc.username, acc.email || "") : ""),
          elo: eloVal !== null ? eloVal : ""
        };
      });

      const currentId = (session && (session.userId || session.email)) || "local_player";
      if (!rawList.some((x) => x.id === currentId || (session && session.email && x.id === session.email))) {
        const parsed = parseValidElo(localStorage.getItem("eloforge_rating"));
        const displayName = session && session.username
          ? sanitizeUsername(session.username, session.email || "")
          : "Player";
        rawList.push({
          id: currentId,
          username: displayName,
          elo: parsed !== null ? parsed : 1000
        });
      }
    }

    rawList.sort((a, b) => {
      const aNum = typeof a.elo === "number" ? a.elo : -Infinity;
      const bNum = typeof b.elo === "number" ? b.elo : -Infinity;
      return bNum - aNum;
    });

    return rawList;
  }

  async function syncProgress(session, progressData) {
    if (!session) return;
    const safeElo = clampElo(progressData.elo, 1000);

    const accounts = loadLocalAccounts();
    if (session.email) {
      accounts[session.email] = {
        ...(accounts[session.email] || {}),
        userId: session.userId || accounts[session.email]?.userId,
        email: session.email,
        username: sanitizeUsername(session.username, session.email),
        elo: safeElo,
        solvedDrills: progressData.solvedDrills,
        reviewQueue: progressData.reviewQueue,
        updatedAt: Date.now()
      };
      saveLocalAccounts(accounts);
    }

    if (session.mode === "supabase" && hasSupabaseConfig() && session.userId) {
      await authedSupabaseRequest(
        session,
        `/rest/v1/chess_profiles`,
        "POST",
        {
          id: session.userId,
          username: sanitizeUsername(session.username, session.email || ""),
          elo: safeElo,
          solved_drills: progressData.solvedDrills,
          review_queue: progressData.reviewQueue,
          updated_at: new Date().toISOString()
        },
        { Prefer: "resolution=merge-duplicates" }
      ).catch((err) => console.warn("syncProgress cloud write failed (saved locally):", err));
    }
  }

  function signOut() {
    setActiveSession(null);
  }

  return {
    hasSupabaseConfig,
    sanitizeUsername,
    containsProfanityOrSlur,
    getActiveSession,
    signUp,
    signIn,
    fetchCloudProfile,
    fetchLeaderboardEntries,
    fetchTopLeaderboard: fetchLeaderboardEntries,
    syncProgress,
    signOut
  };
})();
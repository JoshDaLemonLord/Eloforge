// Cross-Device Account & Elo Sync (Supabase + Local Account Fallback)
const AuthService = (() => {
  const SUPABASE_URL = "https://onqrxqlhehxgucciaawq.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_oOEjPSXYoaAifnez6fcWvQ_saD3dXI6";

  const ACCOUNTS_STORAGE_KEY = "eloforge_accounts_v1";
  const SESSION_STORAGE_KEY = "eloforge_active_user_v1";

  function hasSupabaseConfig() {
    return Boolean(
      SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      SUPABASE_URL.startsWith("https://")
    );
  }

  function loadLocalAccounts() {
    try {
      return JSON.parse(localStorage.getItem(ACCOUNTS_STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveLocalAccounts(accounts) {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  }

  function getActiveSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY)) || null;
    } catch {
      return null;
    }
  }

  function setActiveSession(session) {
    if (session) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }

  async function hashPassword(password) {
    const enc = new TextEncoder().encode(password);
    const buf = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async function supabaseRequest(path, method = "GET", body = null, token = null) {
    const headers = {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json"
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
      throw new Error(data.msg || data.error_description || data.message || "Supabase request failed");
    }
    return data;
  }

  async function signUp(email, password, username) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (username || cleanEmail.split("@")[0]).trim();

    if (hasSupabaseConfig()) {
      const authData = await supabaseRequest("/auth/v1/signup", "POST", {
        email: cleanEmail,
        password,
        data: { username: cleanName }
      });

      const userId = authData.user?.id;
      const token = authData.access_token;
      const defaultProfile = {
        id: userId,
        username: cleanName,
        elo: 1000,
        solved_drills: [],
        review_queue: [],
        updated_at: new Date().toISOString()
      };

      if (userId && token) {
        await supabaseRequest("/rest/v1/chess_profiles", "POST", defaultProfile, token).catch(() => {});
        const session = {
          mode: "supabase",
          userId,
          email: cleanEmail,
          username: cleanName,
          token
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
      elo: 1000,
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
      const username = authData.user.user_metadata?.username || cleanEmail.split("@")[0];

      const rows = await supabaseRequest(
        `/rest/v1/chess_profiles?id=eq.${encodeURIComponent(userId)}&select=*`,
        "GET",
        null,
        token
      ).catch(() => []);

      let profile = rows[0];
      if (!profile) {
        profile = {
          id: userId,
          username,
          elo: 1000,
          solved_drills: [],
          review_queue: [],
          updated_at: new Date().toISOString()
        };
        await supabaseRequest("/rest/v1/chess_profiles", "POST", profile, token).catch(() => {});
      }

      const session = { mode: "supabase", userId, email: cleanEmail, username, token };
      setActiveSession(session);
      return { session, profile };
    }

    const accounts = loadLocalAccounts();
    const acc = accounts[cleanEmail];
    if (!acc) throw new Error("No account found for that email.");
    const pwHash = await hashPassword(password);
    if (acc.pwHash !== pwHash) throw new Error("Incorrect password.");

    const session = { mode: "local", email: cleanEmail, username: acc.username };
    setActiveSession(session);
    return { session, profile: acc };
  }

  async function fetchCloudProfile(session) {
    if (!session) return null;
    if (session.mode === "supabase" && hasSupabaseConfig() && session.userId && session.token) {
      const rows = await supabaseRequest(
        `/rest/v1/chess_profiles?id=eq.${encodeURIComponent(session.userId)}&select=*`,
        "GET",
        null,
        session.token
      ).catch(() => []);
      return rows[0] || null;
    }

    const accounts = loadLocalAccounts();
    return accounts[session.email] || null;
  }

  async function fetchTopLeaderboard(session, limit = 100) {
    if (session && session.mode === "supabase" && hasSupabaseConfig() && session.token) {
      const rows = await supabaseRequest(
        `/rest/v1/chess_profiles?select=id,username,elo&order=elo.desc.nullslast&limit=${limit}`,
        "GET",
        null,
        session.token
      ).catch(() => []);

      if (Array.isArray(rows)) {
        return rows.map((r) => ({
          id: r.id || "",
          username: r.username ?? "",
          elo: typeof r.elo === "number" ? r.elo : ""
        }));
      }
    }

    const accounts = loadLocalAccounts();
    const list = Object.values(accounts).map((acc, idx) => ({
      id: acc.email || `local_${idx}`,
      username: acc.username ?? "",
      elo: typeof acc.elo === "number" ? acc.elo : ""
    }));

    if (session && session.email && !list.some((x) => x.id === session.email)) {
      list.push({
        id: session.email,
        username: session.username ?? "",
        elo: parseInt(localStorage.getItem("eloforge_rating"), 10) || ""
      });
    }

    list.sort((a, b) => {
      const aNum = typeof a.elo === "number" ? a.elo : -Infinity;
      const bNum = typeof b.elo === "number" ? b.elo : -Infinity;
      return bNum - aNum;
    });

    return list.slice(0, limit);
  }

  async function syncProgress(session, progressData) {
    if (!session) return;
    if (session.mode === "supabase" && hasSupabaseConfig() && session.userId && session.token) {
      await supabaseRequest(
        `/rest/v1/chess_profiles?id=eq.${encodeURIComponent(session.userId)}`,
        "PATCH",
        {
          elo: progressData.elo,
          solved_drills: progressData.solvedDrills,
          review_queue: progressData.reviewQueue,
          updated_at: new Date().toISOString()
        },
        session.token
      ).catch(() => {});
      return;
    }

    const accounts = loadLocalAccounts();
    if (accounts[session.email]) {
      accounts[session.email] = {
        ...accounts[session.email],
        elo: progressData.elo,
        solvedDrills: progressData.solvedDrills,
        reviewQueue: progressData.reviewQueue,
        updatedAt: Date.now()
      };
      saveLocalAccounts(accounts);
    }
  }

  function signOut() {
    setActiveSession(null);
  }

  return {
    hasSupabaseConfig,
    getActiveSession,
    signUp,
    signIn,
    fetchCloudProfile,
    fetchTopLeaderboard,
    syncProgress,
    signOut
  };
})();

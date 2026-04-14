// lib/api.ts

const API_BASE = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "campusmatch_token";

// ============================================
// TOKEN MANAGEMENT FUNCTIONS
// ============================================
export const getToken = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  console.log("🔑 getToken:", token ? `${token.substring(0, 50)}...` : "null");
  return token;
};

export const setToken = (token: string) => {
  console.log("🔑 setToken called, token length:", token?.length);
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
    console.log("🔑 Token saved to localStorage");
    // Verify save
    const saved = localStorage.getItem(TOKEN_KEY);
    console.log("🔑 Verification - token in storage:", saved ? "Yes" : "No");
  } else {
    console.log("🔑 setToken called with empty token");
  }
};

export const removeToken = () => {
  console.log("🔑 removeToken called");
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("user");
};

// Check if token is valid (not expired)
export const isTokenValid = (): boolean => {
  const token = getToken();
  if (!token) return false;
  
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const expiry = payload.exp * 1000;
    const isValid = Date.now() < expiry;
    console.log("🔑 Token valid:", isValid, "Expires:", new Date(expiry));
    return isValid;
  } catch (error) {
    console.error("🔑 Error checking token validity:", error);
    return false;
  }
};

type ApiFetchOptions = Omit<RequestInit, "body"> & {
  body?: BodyInit | Record<string, unknown>;
};

// ============================================
// MAIN API FETCH FUNCTION
// ============================================
export const apiFetch = async (path: string, options: ApiFetchOptions = {}) => {
  const token = getToken();
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;
  const isUrlSearchParams = options.body instanceof URLSearchParams;
  
  // Debug logging
  console.log(`📤 API Request: ${options.method || 'GET'} ${path}`);
  console.log(`🔑 Token present: ${!!token}`);
  
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
    console.log("🔑 Authorization header set");
  } else {
    console.log("⚠️ No token found for request");
  }
  
  // Only set Content-Type for non-FormData requests
  const hasContentType = headers.has("Content-Type");
  if (!isFormData && !isUrlSearchParams && !hasContentType) {
    if (typeof options.body === "object" || typeof options.body === "string") {
      headers.set("Content-Type", "application/json");
    }
  }
  
  // If it's FormData, remove Content-Type to let browser set it with boundary
  if (isFormData) {
    headers.delete("Content-Type");
    console.log("📎 FormData detected - Content-Type removed for multipart upload");
  }

  const cleanedPath = path.startsWith("/") ? path : `/${path}`;
  
  // Prepare request body
  let requestBody: BodyInit | undefined;
  if (options.body) {
    if (isFormData || isUrlSearchParams || typeof options.body === "string" || 
        options.body instanceof Blob || options.body instanceof ArrayBuffer || 
        ArrayBuffer.isView(options.body)) {
      requestBody = options.body as BodyInit;
      console.log("📎 Using raw body (FormData/Blob/etc)");
    } else {
      requestBody = JSON.stringify(options.body);
      console.log("📝 Using JSON body:", JSON.stringify(options.body).substring(0, 200));
    }
  }

  let response: Response;
  const fullUrl = `${API_BASE}${cleanedPath}`;
  console.log(`🌐 Fetching: ${fullUrl}`);
  
  try {
    response = await fetch(fullUrl, {
      ...options,
      headers,
      body: requestBody,
    });
    console.log(`📥 Response status: ${response.status}`);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unable to reach backend";
    console.error(`❌ Network error: ${message}`);
    const networkError = new Error("Backend unreachable. Please check your backend server and network connection.") as Error & { isNetworkError?: boolean; originalMessage?: string };
    networkError.isNetworkError = true;
    networkError.originalMessage = message;
    throw networkError;
  }

  // Handle 401 Unauthorized
  if (response.status === 401) {
    console.log("🔑 401 Unauthorized - Token may be expired or invalid");
    removeToken();
    throw new Error("Session expired. Please login again.");
  }

  // Handle 404 Not Found
  if (response.status === 404) {
    console.log("❌ 404 Not Found - Endpoint may be incorrect");
    throw new Error(`API endpoint not found: ${path}`);
  }

  // Parse response
  let body = null;
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      body = await response.json();
      console.log("📥 Response JSON:", body);
    } catch (e) {
      console.error("Failed to parse JSON response:", e);
      body = null;
    }
  } else {
    const text = await response.text();
    console.log("📥 Response text:", text.substring(0, 200));
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { message: text };
    }
  }
  
  if (!response.ok) {
    const errorMessage = body?.message || body?.error || response.statusText || "API request failed";
    console.error(`❌ API Error (${response.status}):`, errorMessage);
    throw new Error(errorMessage);
  }
  
  return body;
};

export const isBackendNetworkError = (error: unknown): error is Error & { isNetworkError?: boolean } =>
  error instanceof Error && (error as any).isNetworkError === true;

// ============================================
// FILE UPLOAD FUNCTION
// ============================================
export const uploadFile = async (path: string, formData: FormData, onProgress?: (percent: number) => void) => {
  const token = getToken();
  
  console.log("📤 Uploading file to:", path);
  console.log("🔑 Token present:", !!token);
  
  if (!token) {
    console.error("❌ No token available for upload");
    throw new Error("No authentication token found. Please login again.");
  }
  
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${token}`);
  
  const cleanedPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = `${API_BASE}${cleanedPath}`;
  console.log("🌐 Upload URL:", fullUrl);
  
  try {
    const response = await fetch(fullUrl, {
      method: "POST",
      headers,
      body: formData,
    });
    
    console.log("📥 Upload response status:", response.status);
    
    if (response.status === 401) {
      console.log("🔑 401 during upload - removing token");
      removeToken();
      throw new Error("Session expired. Please login again.");
    }
    
    if (response.status === 404) {
      console.log("❌ 404 during upload - endpoint not found");
      throw new Error("Upload endpoint not found. Please check backend routes.");
    }
    
    const data = await response.json();
    console.log("📥 Upload response data:", data);
    
    if (!response.ok) {
      throw new Error(data.error || data.message || "Upload failed");
    }
    
    return data;
  } catch (error) {
    console.error("❌ Upload error:", error);
    throw error;
  }
};

// ============================================
// HELPER FUNCTION TO CHECK AUTH STATUS
// ============================================
export const isAuthenticated = (): boolean => {
  const token = getToken();
  if (!token) return false;
  return isTokenValid();
};

// ============================================
// LOGOUT FUNCTION
// ============================================
export const logout = () => {
  console.log("🔑 Logging out - clearing all auth data");
  removeToken();
  window.location.href = "/login";
};
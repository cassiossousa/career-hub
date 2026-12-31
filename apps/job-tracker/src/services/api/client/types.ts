export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  data: T;
}

export interface ApiClientConfig {
  /** API origin; empty string resolves requests against the page origin. */
  apiUrl: string;
  /** Sent as `Authorization: Bearer <apiKey>`; empty string omits the header. */
  apiKey: string;
}

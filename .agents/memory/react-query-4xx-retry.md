---
name: React Query 4xx retry fix
description: Why React Query must not retry on 4xx errors in this project, and how to configure it
---

## The rule
Configure the QueryClient to NOT retry on 4xx HTTP errors.

## Why
`useGetSession()` is called on both the Login page and ProtectedRoute. When the user is not authenticated, the API returns 401. By default React Query retries 3 times with exponential backoff. During those retries, `isLoading` stays true. Both Login.tsx (`if (sessionLoading) return null`) and ProtectedRoute return nothing, causing a blank page for several seconds — sometimes indefinitely.

## How to apply
In App.tsx, configure the QueryClient:

```tsx
import { ApiError } from '@workspace/api-client-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
      staleTime: 30_000,
    },
  },
});
```

Also export `ApiError` from `lib/api-client-react/src/index.ts`:
```ts
export { setBaseUrl, setAuthTokenGetter, ApiError } from "./custom-fetch";
```

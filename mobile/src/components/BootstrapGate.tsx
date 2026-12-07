import React, { useEffect } from "react";
import { tokenStorage } from "@/services/secureStorage";
import { chatHubService } from "@/services/signalRClient";
import {
  useGetBasketQuery,
  useGetFavoritesQuery,
  useGetMeQuery,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { store } from "@/store/index";
import {
  markHydrated,
  selectAccessToken,
  selectAuthHydrated,
  selectIsAuthenticated,
  setCredentials,
} from "@/store/slices/authSlice";

export function BootstrapGate({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const hydrated = useAppSelector(selectAuthHydrated);
  const accessToken = useAppSelector(selectAccessToken);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await tokenStorage.load();
        if (active && stored.accessToken && stored.refreshToken) {
          dispatch(
            setCredentials({
              accessToken: stored.accessToken,
              refreshToken: stored.refreshToken,
            })
          );
        }
      } finally {
        if (active) {
          dispatch(markHydrated());
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [dispatch]);

  useGetMeQuery(undefined, { skip: !hydrated || !accessToken });
  useGetBasketQuery(undefined, { skip: !isAuthenticated });
  useGetFavoritesQuery(undefined, { skip: !isAuthenticated });

  useEffect(() => {
    if (isAuthenticated) {
      void chatHubService.connect(store);
    } else {
      void chatHubService.disconnect();
    }
  }, [isAuthenticated]);

  return <>{children}</>;
}

"use client";

import NextLink from "next/link";
import {
  useParams as useNextParams,
  useSearchParams as useNextSearchParams,
  usePathname,
  useRouter,
} from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { useCallback, useEffect } from "react";

type Params = Record<string, string | string[] | undefined>;
type LinkProps = Omit<ComponentProps<typeof NextLink>, "className" | "href"> & {
  className?: string;
  end?: boolean;
  to: string;
  viewTransition?: boolean;
};
type NavLinkProps = Omit<LinkProps, "className"> & {
  className?: string | ((state: { isActive: boolean }) => string);
};

/** `to` compatibility for shared UI while its navigation moves to Next. */
export function Link({
  end: _end,
  to,
  viewTransition: _transition,
  ...props
}: LinkProps) {
  return <NextLink href={to} {...props} />;
}

export function NavLink({
  className,
  end = false,
  to,
  viewTransition: _transition,
  ...props
}: NavLinkProps) {
  const pathname = usePathname();
  const isActive = end
    ? pathname === to
    : pathname === to || pathname.startsWith(`${to}/`);
  const resolvedClassName =
    typeof className === "function" ? className({ isActive }) : className;
  return (
    <NextLink
      aria-current={isActive ? "page" : undefined}
      className={resolvedClassName}
      href={to}
      {...props}
    />
  );
}

export function useParams<
  T extends Params = Record<string, string | undefined>,
>(): Readonly<T> {
  return useNextParams() as Readonly<T>;
}

export function useLocation() {
  const pathname = usePathname();
  const searchParams = useNextSearchParams();
  const search = searchParams.toString();
  return {
    hash: typeof window === "undefined" ? "" : window.location.hash,
    pathname,
    search: search ? `?${search}` : "",
  };
}

export function useNavigate() {
  const router = useRouter();
  return useCallback(
    (
      to: string | number,
      options?: { replace?: boolean; scroll?: boolean }
    ) => {
      if (typeof to === "number") {
        if (to < 0) {
          router.back();
        } else if (to > 0) {
          router.forward();
        }
        return;
      }
      if (options?.replace) {
        router.replace(to, { scroll: options.scroll });
        return;
      }
      router.push(to, { scroll: options?.scroll });
    },
    [router]
  );
}

export type SetURLSearchParams = (
  next:
    | URLSearchParams
    | Record<string, string>
    | string
    | ((current: URLSearchParams) => URLSearchParams),
  options?: { replace?: boolean; state?: unknown }
) => void;

export function useSearchParams(): [URLSearchParams, SetURLSearchParams] {
  const pathname = usePathname();
  const params = useNextSearchParams();
  const router = useRouter();
  const setParams = useCallback<SetURLSearchParams>(
    (next, options) => {
      let updated: URLSearchParams;
      if (typeof next === "function") {
        updated = next(new URLSearchParams(params.toString()));
      } else if (next instanceof URLSearchParams) {
        updated = next;
      } else {
        updated = new URLSearchParams(next);
      }
      const query = updated.toString();
      const url = query ? `${pathname}?${query}` : pathname;
      if (options?.replace) {
        router.replace(url, { scroll: false });
      } else {
        router.push(url, { scroll: false });
      }
    },
    [params, pathname, router]
  );
  return [new URLSearchParams(params.toString()), setParams];
}

export function Navigate({
  replace = false,
  to,
}: {
  replace?: boolean;
  to: string;
}): ReactNode {
  const navigate = useNavigate();
  useEffect(() => navigate(to, { replace }), [navigate, replace, to]);
  return null;
}

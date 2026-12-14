import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

// AuthForm lee ?modo= con useSearchParams: con cacheComponents necesita <Suspense>.
export default function AccesoPage() {
  return (
    <Suspense fallback={null}>
      <AuthForm />
    </Suspense>
  );
}

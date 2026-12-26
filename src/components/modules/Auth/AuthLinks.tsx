import Link from "next/link";

function AuthLink({ question, href, label }: { question: string; href: "/login" | "/signup"; label: string }) {
  return (
    <p className="mt-6 text-sm text-muted-foreground">
      {question}{" "}
      <Link href={href} className="inline-block py-1 font-medium text-foreground underline underline-offset-4">
        {label}
      </Link>
    </p>
  );
}

export const SignInLink = () => <AuthLink question="Have an account?" href="/login" label="Sign in" />;
export const SignUpLink = () => <AuthLink question="New here?" href="/signup" label="Create an account" />;

import App from "../ui";

export const metadata = {
  title: "Sign in",
  alternates: { canonical: "https://ping-pong.pro/login" },
};

export default function LoginPage() {
  return <App initialSignIn />;
}

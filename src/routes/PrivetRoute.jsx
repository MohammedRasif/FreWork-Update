import { Navigate, useLocation } from "react-router-dom";

/**
 * Protects authenticated routes (`/cont/*`, `/agentie/*`, `/dashboard/*`).
 * Preserves the full destination (`pathname + search + hash`) via both `?next=`
 * and `location.state.from` so deep links from Email/WhatsApp/Telegram alerts
 * (e.g., `/cont/mesaje/:id`, `/agentie/mesaje/:id`) resume immediately after login.
 */
const PrivateRoute = ({ children }) => {
  const access_token = localStorage.getItem("access_token");
  const location = useLocation();

  if (access_token) {
    return children;
  }

  const nextPath = `${location.pathname}${location.search}${location.hash}`;
  return (
    <Navigate
      to={`/autentificare?next=${encodeURIComponent(nextPath)}`}
      state={{ from: nextPath }}
      replace
    />
  );
};

export default PrivateRoute;
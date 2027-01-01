import { Navigate, useLocation } from "react-router-dom";

/**
 * Protects authenticated routes (`/cont/*`, `/agentie/*`, `/dashboard/*`, `/in-asteptare`).
 * Preserves the full destination (`pathname + search + hash`) via both `?next=`
 * and `location.state.from` so deep links from Email/WhatsApp/Telegram alerts
 * resume immediately after login.
 * Protected agency routes (`/agentie/*`, `/in-asteptare`) additionally pass
 * `role=agency&locked=1` so agencies land directly on the password-only Agency
 * Login view without displaying the customer OTP option.
 */
const PrivateRoute = ({ children }) => {
  const access_token = localStorage.getItem("access_token");
  const location = useLocation();

  if (access_token) {
    return children;
  }

  const nextPath = `${location.pathname}${location.search}${location.hash}`;
  const isAgencyRoute =
    location.pathname.startsWith("/agentie") ||
    location.pathname === "/in-asteptare";
  const loginQuery = isAgencyRoute
    ? `role=agency&locked=1&next=${encodeURIComponent(nextPath)}`
    : `next=${encodeURIComponent(nextPath)}`;
  return (
    <Navigate
      to={`/autentificare?${loginQuery}`}
      state={
        isAgencyRoute
          ? { from: nextPath, loginRole: "agency", lockRole: true }
          : { from: nextPath }
      }
      replace
    />
  );
};

export default PrivateRoute;
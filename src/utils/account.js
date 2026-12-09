// Jobs and check in/out open once a superadmin approves the identity document.
// PAN and bank are asked for afterwards: they are needed to get paid, not to work.
export const isAccountReady = (user) => Boolean(user?.is_id_verified);

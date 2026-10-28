// Jobs, schedule and materials open only once every verification step is done.
export const isAccountReady = (user) =>
  Boolean(user?.is_verified && user?.is_pan_verified && user?.is_bank_details_verified && user?.is_id_verified);

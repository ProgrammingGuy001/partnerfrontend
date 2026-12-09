// Jobs open only once every verification step is done; check in/out opens before that.
export const isAccountReady = (user) =>
  Boolean(user?.is_verified && user?.is_pan_verified && user?.is_bank_details_verified && user?.is_id_verified);

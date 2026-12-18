// Merchant settings must always use the public HTTPS endpoint, even in a local preview.
const callbackBase = 'https://api2.ldcstore.com/api/shop/ldc'
export const ldcNotifyUrl = callbackBase + '/notify'
export const ldcReturnUrl = callbackBase + '/return'

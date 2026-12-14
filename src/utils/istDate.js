// One definition of "today": the calendar day in India, whatever the phone's clock zone says.
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const WEEKDAY = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' });

export const todayIST = () => DAY.format(new Date());
export const isSundayIST = () => WEEKDAY.format(new Date()) === 'Sun';

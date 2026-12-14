import React from 'react';

// Inline message under a form or card. tone: 'destructive' | 'warning'.
const Message = ({ tone = 'destructive', children }) => (
  <p role="alert" className={`rounded-lg border p-3 text-base ${tone === 'destructive' ? 'border-destructive/30 bg-destructive/10 text-destructive' : 'border-warning/30 bg-warning/10 text-warning'}`}>{children}</p>
);

export default Message;

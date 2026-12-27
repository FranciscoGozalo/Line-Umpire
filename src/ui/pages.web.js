/* The report in a browser, for looking at the app there: the pages it would be made of. */
import React from 'react';

export const Pages = ({ html }) => <iframe title="Report" srcDoc={html} style={{ border: 0, width: '100%', height: '100%', display: 'block', background: '#fff' }} />;

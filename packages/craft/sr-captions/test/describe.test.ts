// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest';
import { describe as said } from '../src/engine';

afterEach(() => {
  document.body.replaceChildren();
});

function render(html: string, selector: string) {
  document.body.innerHTML = html;
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return said(element);
}

test('says a button by its text, its role and why it is unavailable', () => {
  expect(
    render(
      `<button aria-disabled="true" aria-describedby="why">Publish</button>
       <span id="why">Add a title to publish.</span>`,
      'button',
    ),
  ).toBe('Publish, button, unavailable. Add a title to publish.');
});

test('names a field from its label and reads its value', () => {
  expect(
    render(`<label for="t">Post title</label><input id="t" value="Hello" required>`, 'input'),
  ).toBe('Post title, text field, required, Hello');
});

test('reads the error message of an invalid field', () => {
  expect(
    render(
      `<label for="t">Title</label>
       <input id="t" aria-invalid="true" aria-errormessage="e"><p id="e">Enter a title.</p>`,
      'input',
    ),
  ).toBe('Title, text field, invalid. Enter a title.');
});

test('says whether a checkbox is checked', () => {
  expect(render(`<label><input type="checkbox" checked> Owner</label>`, 'input')).toBe(
    'Owner, checkbox, checked',
  );
});

test('says the chosen option of a select', () => {
  expect(
    render(
      `<label for="c">Channel</label>
       <select id="c"><option>Announcements</option><option selected>Engineering</option></select>`,
      'select',
    ),
  ).toBe('Channel, combo box, Engineering');
});

test('says a disclosure is collapsed and what it opens', () => {
  expect(
    render(`<button aria-expanded="false" aria-haspopup="dialog">Delete</button>`, 'button'),
  ).toBe('Delete, button, collapsed, opens a dialog');
});

test('prefers aria-labelledby, then aria-label, over content', () => {
  expect(
    render(`<span id="l">Close dialog</span><button aria-labelledby="l">X</button>`, 'button'),
  ).toBe('Close dialog, button');
  expect(render(`<button aria-label="Close">X</button>`, 'button')).toBe('Close, button');
});

test('leaves out text hidden from assistive technology', () => {
  expect(render(`<a href="/a">Docs <span aria-hidden="true">→</span></a>`, 'a')).toBe('Docs, link');
});

test('never says how long a password is, not what it is', () => {
  expect(
    render(`<label for="p">Password</label><input id="p" type="password" value="secret">`, 'input'),
  ).toBe('Password, secure text field, 6 characters');
});

test('says headings with their level', () => {
  expect(render(`<h2>Setup</h2>`, 'h2')).toBe('Setup, heading, level 2');
});

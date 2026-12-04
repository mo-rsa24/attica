// Pipe `git show HEAD:frontend/src/ProfilePage.jsx` into this check.
// Compare the original component, ignoring presentation attributes.
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('@babel/parser');
const assert = require('node:assert/strict');
const repo = path.resolve(__dirname, '../../../..');
const filename = 'frontend/src/ProfilePage.jsx';
function normalize(source) {
    const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] });
    function clean(value) {
        if (Array.isArray(value)) return value.filter(item => !(item?.type === 'ImportDeclaration' && item.source.value === './profile-edit.css') && !(item?.type === 'JSXAttribute' && ['className', 'role', 'aria-label', 'aria-pressed'].includes(item.name.name))).map(clean);
        if (!value || typeof value !== 'object') return value;
        return Object.fromEntries(Object.entries(value).filter(([key]) => !['start', 'end', 'loc', 'extra', 'comments', 'leadingComments', 'trailingComments', 'innerComments', 'tokens'].includes(key)).map(([key, child]) => [key, clean(child)]));
    }
    return clean(ast);
}
assert.deepEqual(normalize(fs.readFileSync(path.join(repo, filename), 'utf8')), normalize(fs.readFileSync(0, 'utf8')));
console.log('PASS: logic, text, controls, conditions, event handlers and payloads match HEAD; only CSS import and presentation/accessibility attributes differ.');

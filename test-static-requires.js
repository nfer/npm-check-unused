'use strict'

const assert = require('assert')
const fs = require('fs')
const path = require('path')
const os = require('os')
const check = require('./lib/in/get-unused-packages')

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'unused-'))
const pkg = {
  name: 'fixture',
  dependencies: { alpha: '*', beta: '*', gamma: '*', dynamic: '*' },
  devDependencies: {}
}
fs.writeFileSync(path.join(cwd, 'package.json'), JSON.stringify(pkg))
fs.writeFileSync(path.join(cwd, 'index.js'), [
  'require("alpha")',
  "require('beta')",
  'require(`gamma/submodule`)',
  'require(`dynamic/${name}`)'
].join('\n'))

const state = new Map([['cwd', cwd], ['cwdPackageJson', pkg]])
check(state).then(() => {
  assert.deepStrictEqual(state.get('unusedDependencies'), ['dynamic'])
}).catch(err => {
  console.error(err)
  process.exitCode = 1
}).then(() => {
  fs.unlinkSync(path.join(cwd, 'index.js'))
  fs.unlinkSync(path.join(cwd, 'package.json'))
  fs.rmdirSync(cwd)
})

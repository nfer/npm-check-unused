'use strict'

const depcheck = require('depcheck')
const ora = require('ora')
const _ = require('lodash')

function staticTemplateRequire (node) {
  if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier' ||
      node.callee.name !== 'require' || node.arguments.length !== 1) return []

  const arg = node.arguments[0]
  if (arg.type !== 'TemplateLiteral' || arg.expressions.length) return []
  return [arg.quasis[0].value.cooked]
}

function skipUnused (currentState) {
  return !currentState.get('cwdPackageJson').name // there's no package.json
}

function getSpecialParsers (currentState) {
  const specialsInput = currentState.get('specials')
  if (!specialsInput) return
  return specialsInput
    .split(',')
    .map((special) => depcheck.special[special])
    .filter(Boolean)
}

function checkUnused (currentState) {
  const spinner = ora(`Checking for unused packages.`)
  spinner.enabled = spinner.enabled && currentState.get('spinner')
  spinner.start()

  return new Promise(resolve => {
    if (skipUnused(currentState)) {
      resolve(currentState)
      return
    }

    const depCheckOptions = {
      // Keep depcheck 0.6's default detectors alongside static template literals.
      detectors: [
        depcheck.detector.importDeclaration,
        depcheck.detector.requireCallExpression,
        depcheck.detector.requireResolveCallExpression,
        depcheck.detector.importCallExpression,
        depcheck.detector.gruntLoadTaskCallExpression,
        staticTemplateRequire
      ],
      ignoreDirs: [
        'sandbox',
        'dist',
        'generated',
        '.generated',
        'fixtures',
        'jspm_packages'
      ],
      ignoreMatches: [
      ],
      specials: getSpecialParsers(currentState)
    }

    depcheck(currentState.get('cwd'), depCheckOptions, resolve)
  }).then(depCheckResults => {
    spinner.stop()
    const unusedDependencies = [].concat(depCheckResults.dependencies, depCheckResults.devDependencies)
    currentState.set('unusedDependencies', unusedDependencies)

    const cwdPackageJson = currentState.get('cwdPackageJson')

    // currently missing will return devDependencies that aren't really missing
    const missingFromPackageJson = _.omit(depCheckResults.missing || {},
      Object.keys(cwdPackageJson.dependencies), Object.keys(cwdPackageJson.devDependencies))
    currentState.set('missingFromPackageJson', missingFromPackageJson)
    return currentState
  })
}

module.exports = checkUnused

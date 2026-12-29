const path = require('node:path')
const config = require('expo/metro-config').getDefaultConfig(__dirname)
config.watchFolders = ['shared', 'src/utils'].map((dir) =>
  path.resolve(__dirname, '..', dir),
)
config.resolver.extraNodeModules = {
  zod: path.resolve(__dirname, 'node_modules/zod'),
}
module.exports = config

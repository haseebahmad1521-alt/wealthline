// Native (Metro) only; the web build is Vite (vite.config.mts).

// Inlines process.env.PUBLIC_* at bundle time so the native app gets the public client config.
function inlinePublicEnv({ types: t }) {
  return {
    visitor: {
      MemberExpression(path) {
        const { object, property } = path.node;
        if (!t.isMemberExpression(object) || !t.isIdentifier(object.object, { name: 'process' })) return;
        if (!t.isIdentifier(object.property, { name: 'env' }) || !t.isIdentifier(property)) return;
        if (!property.name.startsWith('PUBLIC_')) return;
        const value = process.env[property.name];
        path.replaceWith(value === undefined ? t.identifier('undefined') : t.stringLiteral(value));
      },
    },
  };
}

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // three.js (native planet) uses static class blocks, which Hermes and the RN preset do not handle.
  plugins: ['@babel/plugin-transform-class-static-block', 'babel-plugin-react-compiler', inlinePublicEnv, 'react-native-worklets/plugin'],
};

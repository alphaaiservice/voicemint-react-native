// Autolinking: the Android package class and the iOS podspec.
module.exports = {
  dependency: {
    platforms: {
      android: {
        packageImportPath: 'import com.alphaaiservice.voicemint.reactnative.VoiceMintPackage;',
        packageInstance: 'new VoiceMintPackage()',
      },
      ios: {},
    },
  },
};

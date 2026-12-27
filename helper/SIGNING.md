# Signing the Windows app

`public/Voice-TTS.exe` is **not signed yet**, so Windows says "Unknown publisher" and may show a blue warning. Everything for signing it is ready. What is missing is a certificate, and a certificate is only given to a person who shows who they are.

Two things to know first:

- A signature shows who made the file and that nobody changed it. It does not take the blue warning away at once: Microsoft's SmartScreen only stops when enough people have used files with the same signature.
- A certificate that you make yourself does not help. Windows does not trust it on anybody else's computer.

## Free: SignPath Foundation

For open source projects. The publisher that Windows shows is then "SignPath Foundation". They ask for proof that people already use the project (downloads, stars, articles), so a new one can be refused. Read [their terms](https://signpath.org/terms) before you apply. The welcome page already has the "Code signing policy" that they ask for.

1. Apply at [signpath.org/apply](https://signpath.org/apply):
   - Repository: `https://github.com/Arifur999/clone-your-voice`
   - Homepage and download page: `https://clone-your-voice.vercel.app/welcome`
   - Privacy policy: `https://clone-your-voice.vercel.app/terms`
   - Tagline: Speak any text in your own voice, on your own Windows computer.
   - Build system: GitHub Actions
2. When they accept, add the predefined trusted build system **GitHub.com** to your organization there. Then make a project with that build system, the slug `clone-your-voice`, the signing policy `release-signing`, and this artifact configuration:

   ```xml
   <artifact-configuration xmlns="http://signpath.io/artifact-configuration/v1">
     <parameters>
       <parameter name="version" required="true" />
     </parameters>
     <zip-file>
       <pe-file path="Voice-TTS.exe" product-name="Voice TTS" product-version="${version}">
         <authenticode-sign />
       </pe-file>
     </zip-file>
   </artifact-configuration>
   ```

3. Give the user of your API token the role of submitter in that signing policy. On GitHub, under **Settings > Secrets and variables > Actions**, add the secret `SIGNPATH_API_TOKEN` and the variable `SIGNPATH_ORGANIZATION_ID`.
4. Under **Actions > Windows app**, press **Run workflow** on `main`, and approve the request on SignPath within an hour. The signed app is then committed, and Vercel puts it online.

## Paid: a certificate in your own name

For example [Certum's open source certificate](https://shop.certum.eu/open-source-code-signing-on-simplysign.html), €49 in December 2026. The publisher is then "Open Source Developer" with your name. Certum checks your identity, and its program SimplySign Desktop makes the certificate appear in your Windows account.

1. Open SimplySign Desktop and sign in there.
2. `npm run sign:helper`
3. Commit `public/Voice-TTS.exe` and `src/lib/computer/helperFile.json`.

The script refuses a certificate that Windows does not trust, and leaves the file as it was.

## After building again

`npm run build:helper` makes a file without a signature, so sign it once more. The website shows the version, the SHA-256 and the signature from `helperFile.json`, and a test checks that they fit the file.

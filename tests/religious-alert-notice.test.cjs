const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const modulePromise =
    import('../src/utils/religiousAlertNotice.ts');

test('Religious alert notices exist in five languages', async () => {
    const { religiousAlertLabels, getReligiousAlertNotice } =
        await modulePromise;

    const languages = ['es', 'en', 'he', 'fr', 'pt'];

    assert.equal(Object.keys(religiousAlertLabels).length, 5);

    const messages = new Set();

    for (const lang of languages) {
        assert.ok(religiousAlertLabels[lang].length > 0);

        const message = getReligiousAlertNotice(lang);

        assert.ok(message.length > 30);
        messages.add(message);
    }

    assert.equal(messages.size, 5);
});

test('Regional language codes select the correct notice', async () => {
    const { getReligiousAlertNotice: notice } =
        await modulePromise;

    for (const [regional, base] of [
        ['es-MX', 'es'],
        ['en-US', 'en'],
        ['he-IL', 'he'],
        ['fr-FR', 'fr'],
        ['pt-BR', 'pt'],
        ['ES-mx', 'es']
    ]) {
        assert.equal(notice(regional), notice(base));
    }
});

test('Unknown languages use safe Spanish fallback', async () => {
    const { getReligiousAlertNotice: notice } =
        await modulePromise;

    for (const lang of [
        undefined, '', 'unknown', '__proto__', 'constructor'
    ]) {
        assert.equal(notice(lang), notice('es'));
    }
});

test('Settings cannot claim notifications were scheduled', async () => {
    const source = fs.readFileSync(
        'src/components/SettingsTab.tsx',
        'utf8'
    );

    assert.ok(
        source.includes(
            'alert(getReligiousAlertNotice(currentLang))'
        )
    );

    assert.ok(
        source.includes('notifBtn: religiousAlertLabels')
    );

    assert.ok(!source.includes('requestNotificationPermissions'));
    assert.ok(!source.includes('alert(textPackage.success)'));
    assert.ok(!source.includes('scheduleShabatNotifications'));
});

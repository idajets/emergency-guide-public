/* Country packs: emergency numbers per country, chosen from the phone's SIM/network/region with no
   internet. Owner: 2 (content), checked by 5. "primary" is the number on the big red button.
   Unknown countries use DEFAULT. Labels: { en, de, <local> } with English fallback.
   Fields: name, primary, numbers[{ n, show, label }], warnings (how official alerts arrive), source (for QA). */
(function () {
  var E = function (en, de, x) { var o = { en: en, de: de }; if (x) for (var k in x) o[k] = x[k]; return o; };
  var EM = E('Emergency (all services)', 'Notruf (alle Dienste)');
  var FIRE_AMB = E('Fire, ambulance, rescue', 'Feuerwehr, Rettungsdienst');
  var POLICE = E('Police', 'Polizei');
  var AMB = E('Ambulance', 'Rettungsdienst');
  var FIRE = E('Fire brigade', 'Feuerwehr');
  var ALSO = E('Also works (EU emergency number)', 'Funktioniert auch (EU-Notruf)');
  var CB = function (name) { return E('Official alerts arrive on your phone by themselves (' + name + '). Follow the radio and official channels.', 'Offizielle Warnungen kommen automatisch aufs Handy (' + name + '). Radio und offizielle Kanäle verfolgen.'); };
  var simple = function (en, de, extra, alert) { var o = { name: E(en, de), primary: '112', numbers: [{ n: '112', label: EM }].concat(extra || []) }; if (alert) o.warnings = CB(alert); return o; };

  window.EA_COUNTRIES = {
    DEFAULT: { primary: '112', numbers: [
      { n: '112', label: E('EU emergency number. Confirm the country you are in.', 'EU-Notruf. Das aktuelle Aufenthaltsland bestätigen.') } ] },

    DE: { name: E('Germany', 'Deutschland'), primary: '112', numbers: [
      { n: '112', label: FIRE_AMB },
      { n: '110', label: POLICE },
      { n: '116117', show: '116 117', label: E('On-call doctor (non-urgent)', 'Ärztlicher Bereitschaftsdienst') } ],
      warnings: E('Warnings: NINA and KATWARN apps, Cell Broadcast (arrives by itself), radio. Siren: 1 min rising and falling = warning, 1 min steady = all clear.',
                  'Warnungen: NINA- und KATWARN-App, Cell Broadcast (kommt automatisch), Radio. Sirene: 1 Min. auf- und abschwellend = Warnung, 1 Min. Dauerton = Entwarnung.'),
      source: 'BBK, bbk.bund.de' },

    AT: { name: E('Austria', 'Österreich'), primary: '112', numbers: [
      { n: '112', label: EM },
      { n: '144', label: AMB },
      { n: '122', label: FIRE },
      { n: '133', label: POLICE },
      { n: '1450', label: E('Health advice line (non-urgent)', 'Gesundheitsberatung (nicht dringend)') } ],
      warnings: E('Alerts: AT-Alert on your phone (arrives by itself), radio (ORF). Siren: 3 min steady = warning, 1 min rising and falling = alarm, 1 min steady = all clear.',
                  'Warnungen: AT-Alert aufs Handy (kommt automatisch), Radio (ORF). Sirene: 3 Min. Dauerton = Warnung, 1 Min. auf- und abschwellend = Alarm, 1 Min. Dauerton = Entwarnung.'),
      source: 'Bundesministerium für Inneres, bmi.gv.at' },

    CH: { name: E('Switzerland', 'Schweiz', { fr: 'Suisse', it: 'Svizzera' }), primary: '112', numbers: [
      { n: '112', label: EM },
      { n: '144', label: AMB },
      { n: '118', label: FIRE },
      { n: '117', label: POLICE },
      { n: '1414', label: E('Rega air rescue', 'Rega Luftrettung') } ],
      warnings: E('Alerts: Alertswiss app and radio. Siren "general alarm": rising and falling tone for 1 minute, repeated after 2 minutes. Go inside and listen to the radio.',
                  'Warnungen: Alertswiss-App und Radio. Sirene „Allgemeiner Alarm“: 1 Min. auf- und abschwellender Ton, nach 2 Min. wiederholt. Ins Haus gehen und Radio hören.'),
      source: 'Alertswiss / Federal Office for Civil Protection, alert.swiss' },

    GB: { name: E('United Kingdom', 'Vereinigtes Königreich'), primary: '999', numbers: [
      { n: '999', label: E('Police, fire, ambulance, coastguard', 'Polizei, Feuerwehr, Rettungsdienst, Küstenwache') },
      { n: '112', label: E('Also works', 'Funktioniert auch') },
      { n: '111', label: E('NHS 111 (urgent, not life-threatening)', 'NHS 111 (dringend, nicht lebensbedrohlich)') },
      { n: '101', label: E('Police (non-emergency)', 'Polizei (kein Notfall)') },
      { n: '105', label: E('Power cut helpline', 'Stromausfall-Hotline') } ],
      warnings: E('Alerts: UK Emergency Alerts arrive on your phone by themselves with a loud siren sound. Follow BBC radio and gov.uk advice.',
                  'Warnungen: UK Emergency Alerts kommen automatisch aufs Handy, mit lautem Sirenenton. BBC-Radio und gov.uk folgen.'),
      source: 'gov.uk, Emergency Alerts; NHS' },

    US: { name: E('United States', 'Vereinigte Staaten'), primary: '911', numbers: [
      { n: '911', label: E('Police, fire, ambulance', 'Polizei, Feuerwehr, Rettungsdienst') },
      { n: '988', label: E('Suicide and crisis lifeline', 'Krisen- und Suizid-Hotline') },
      { n: '18002221222', show: '1-800-222-1222', label: E('Poison control', 'Giftnotruf') } ],
      warnings: E('Alerts: Wireless Emergency Alerts arrive on your phone by themselves. Also NOAA Weather Radio and the FEMA app.',
                  'Warnungen: Wireless Emergency Alerts kommen automatisch aufs Handy. Außerdem NOAA Weather Radio und die FEMA-App.'),
      source: 'ready.gov; FCC' },

    NO: { name: E('Norway', 'Norwegen'), primary: '113', numbers: [
      { n: '113', label: E('Ambulance (medical emergency)', 'Rettungsdienst (medizinischer Notfall)') },
      { n: '110', label: FIRE },
      { n: '112', label: E('Police (112 is the police in Norway)', 'Polizei (112 ist in Norwegen die Polizei)') },
      { n: '116117', show: '116 117', label: E('Out-of-hours doctor (legevakt)', 'Ärztlicher Notdienst (Legevakt)') } ],
      source: 'DSB, dsb.no' },

    FR: { name: E('France', 'Frankreich', { fr: 'France' }), primary: '112', numbers: [
      { n: '112', label: E('Emergency (all services)', 'Notruf (alle Dienste)', { fr: 'Urgences (tous services)' }) },
      { n: '15', label: E('SAMU (medical emergency)', 'SAMU (medizinischer Notfall)', { fr: 'SAMU (urgence médicale)' }) },
      { n: '18', label: E('Fire brigade (pompiers)', 'Feuerwehr', { fr: 'Pompiers' }) },
      { n: '17', label: E('Police', 'Polizei', { fr: 'Police' }) },
      { n: '114', label: E('Emergency by SMS (deaf or unable to speak)', 'Notruf per SMS (gehörlos oder nicht sprechfähig)', { fr: 'Urgences par SMS (sourds ou ne pouvant pas parler)' }) } ],
      warnings: CB('FR-Alert'), source: 'service-public.fr' },

    ES: { name: E('Spain', 'Spanien', { es: 'España' }), primary: '112', numbers: [
      { n: '112', label: E('Emergency (all services)', 'Notruf (alle Dienste)', { es: 'Emergencias (todos los servicios)' }) },
      { n: '091', label: E('National Police', 'Nationalpolizei', { es: 'Policía Nacional' }) },
      { n: '062', label: E('Guardia Civil', 'Guardia Civil', { es: 'Guardia Civil' }) } ],
      warnings: CB('ES-Alert'), source: 'Protección Civil, proteccioncivil.es' },

    IT: { name: E('Italy', 'Italien', { it: 'Italia' }), primary: '112', numbers: [
      { n: '112', label: E('Emergency (all services)', 'Notruf (alle Dienste)', { it: 'Emergenza (tutti i servizi)' }) },
      { n: '118', label: E('Ambulance', 'Rettungsdienst', { it: 'Emergenza sanitaria' }) },
      { n: '115', label: E('Fire brigade', 'Feuerwehr', { it: 'Vigili del fuoco' }) },
      { n: '113', label: E('State police', 'Staatspolizei', { it: 'Polizia di Stato' }) } ],
      warnings: CB('IT-alert'), source: 'Protezione Civile, protezionecivile.gov.it' },

    PL: { name: E('Poland', 'Polen', { pl: 'Polska' }), primary: '112', numbers: [
      { n: '112', label: E('Emergency (all services)', 'Notruf (alle Dienste)', { pl: 'Numer alarmowy (wszystkie służby)' }) },
      { n: '999', label: E('Ambulance', 'Rettungsdienst', { pl: 'Pogotowie ratunkowe' }) },
      { n: '998', label: E('Fire brigade', 'Feuerwehr', { pl: 'Straż pożarna' }) },
      { n: '997', label: E('Police', 'Polizei', { pl: 'Policja' }) } ],
      warnings: CB('Alert RCB'), source: 'Rządowe Centrum Bezpieczeństwa, gov.pl/rcb' },

    NL: simple('Netherlands', 'Niederlande', [{ n: '09008844', show: '0900 8844', label: E('Police (non-emergency)', 'Polizei (kein Notfall)') }], 'NL-Alert'),
    BE: simple('Belgium', 'Belgien', [{ n: '101', label: POLICE }], 'BE-Alert'),
    LU: simple('Luxembourg', 'Luxemburg', [{ n: '113', label: POLICE }], 'LU-Alert'),
    IE: { name: E('Ireland', 'Irland'), primary: '112', numbers: [{ n: '112', label: EM }, { n: '999', label: E('Also works', 'Funktioniert auch') }] },
    CZ: simple('Czechia', 'Tschechien', [{ n: '155', label: AMB }, { n: '150', label: FIRE }, { n: '158', label: POLICE }]),
    SK: simple('Slovakia', 'Slowakei', [{ n: '155', label: AMB }, { n: '150', label: FIRE }, { n: '158', label: POLICE }]),
    HU: simple('Hungary', 'Ungarn', [{ n: '104', label: AMB }, { n: '105', label: FIRE }, { n: '107', label: POLICE }]),
    HR: simple('Croatia', 'Kroatien', [{ n: '194', label: AMB }, { n: '193', label: FIRE }, { n: '192', label: POLICE }]),
    SI: simple('Slovenia', 'Slowenien', [{ n: '113', label: POLICE }]),
    GR: simple('Greece', 'Griechenland', [{ n: '166', label: AMB }, { n: '199', label: FIRE }, { n: '100', label: POLICE }]),
    CY: simple('Cyprus', 'Zypern', [{ n: '199', label: ALSO }]),
    LV: simple('Latvia', 'Lettland', [{ n: '113', label: AMB }, { n: '110', label: POLICE }]),
    SE: simple('Sweden', 'Schweden', [{ n: '1177', show: '1177', label: E('Healthcare advice (non-urgent)', 'Gesundheitsberatung (nicht dringend)') }, { n: '11414', show: '114 14', label: E('Police (non-emergency)', 'Polizei (kein Notfall)') }]),
    FI: simple('Finland', 'Finnland', [{ n: '116117', show: '116 117', label: E('Medical helpline (non-urgent)', 'Ärztlicher Rat (nicht dringend)') }]),
    DK: simple('Denmark', 'Dänemark', [{ n: '114', label: E('Police (non-emergency)', 'Polizei (kein Notfall)') }]),
    EE: simple('Estonia', 'Estland'), LT: simple('Lithuania', 'Litauen'), BG: simple('Bulgaria', 'Bulgarien'),
    RO: simple('Romania', 'Rumänien', null, 'RO-Alert'), PT: simple('Portugal', 'Portugal'), MT: simple('Malta', 'Malta'),
    IS: simple('Iceland', 'Island')
  };
})();

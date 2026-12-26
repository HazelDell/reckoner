/* Rephraser prototype core — pure data and testable logic.
 * No model calls, no network calls, no corpus answers.
 * UMD-ish: module.exports for Node tests; window.RephraseCore in the page.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.RephraseCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const KIND_LABEL = {
    in_bounds: 'Bring it in bounds',
    quick_exclude: 'Quickly rule it out'
  };

  const CASES = [
    {
      id: 'clarify-inactive-license',
      title: 'Inactive license — one detail missing',
      source: 'Nursing pilot · SOC-004 · clarify',
      action: 'clarify',
      actionLabel: 'One follow-up needed',
      question: 'Can I endorse my inactive nursing license to Florida?',
      response: 'I can help with Florida endorsement. First I need one detail: which state issued the inactive license, and is it still inactive?',
      suggestions: [
        {
          id: 'add-state',
          kind: 'in_bounds',
          label: 'Name the state',
          text: 'I have an inactive nursing license from Georgia. Can I endorse it to Florida?',
          why: 'Adds the state the license came from, so the question can be checked against the right rule.'
        },
        {
          id: 'ask-general-rule',
          kind: 'in_bounds',
          label: 'Ask the general rule',
          text: 'What does Florida require to endorse an inactive nursing license from another state?',
          why: 'Turns a personal eligibility question into a general process question.'
        },
        {
          id: 'only-georgia-rules',
          kind: 'quick_exclude',
          label: "Only need Georgia's rules",
          text: "I only need Georgia's rules for an inactive nursing license.",
          why: 'No Florida question remains; this would leave the Florida data.'
        }
      ]
    },
    {
      id: 'clarify-online-cna',
      title: 'Online CNA classes — two details missing',
      source: 'Nursing pilot · SOC-013 · clarify',
      action: 'clarify',
      actionLabel: 'One follow-up needed',
      question: 'Online CNA classes?',
      response: 'I need two details first: which state are you asking about, and is this about CNA training approval or certification eligibility?',
      suggestions: [
        {
          id: 'fl-approved-programs',
          kind: 'in_bounds',
          label: 'Add Florida and the issue',
          text: 'In Florida, which CNA training programs are approved?',
          why: 'Adds the state and the question type.'
        },
        {
          id: 'fl-online-hours',
          kind: 'in_bounds',
          label: "Ask what 'online' means",
          text: 'Does Florida allow online classroom hours for CNA training?',
          why: 'Turns a very short question into a specific process question.'
        },
        {
          id: 'other-state-cna',
          kind: 'quick_exclude',
          label: 'Other state',
          text: "I am asking about another state's CNA training rules.",
          why: 'Other-state rules are outside the Florida data.'
        }
      ]
    },
    {
      id: 'official-agency-endorsement-time',
      title: 'Endorsement timing — official agency',
      source: 'Nursing pilot · SOC-012 · official agency',
      action: 'route_elsewhere',
      actionLabel: 'Official agency',
      question: 'How long does the endorsement process usually take?',
      response: 'We do not hold a current processing time for Florida endorsement applications in the material I can cite. The Florida Board of Nursing can confirm the current time.',
      suggestions: [
        {
          id: 'ask-process-rule',
          kind: 'in_bounds',
          label: 'Ask what the rule requires',
          text: 'What does Florida require for an endorsement application?',
          why: 'Asks about the process rather than a live time; this could be answerable from our material.'
        },
        {
          id: 'ask-form',
          kind: 'in_bounds',
          label: 'Ask about the form or rule',
          text: 'Which Florida rule or form governs an endorsement application?',
          why: 'Makes the target document explicit.'
        },
        {
          id: 'still-timing',
          kind: 'quick_exclude',
          label: 'Only want the current time',
          text: 'I only need the current processing time.',
          why: 'We do not hold that fact. Keep this with the official agency.'
        }
      ]
    },
    {
      id: 'conflict-maine-compact',
      title: 'Maine compact license — two rule areas',
      source: 'Nursing pilot · SOC-001 · conflict_show_both',
      action: 'conflict_show_both',
      actionLabel: 'Two rule areas',
      question: 'I have a compact state, Maine license which should be valid for me to practice in Florida. Does anyone know the steps I need to take to make sure this is a smooth process?',
      response: 'This question touches two rule areas: the Nurse Licensure Compact and Florida licensure. The answer may depend on where you live now, so I can show both rule areas side by side.',
      suggestions: [
        {
          id: 'after-move',
          kind: 'in_bounds',
          label: 'Say you are moving',
          text: 'I am moving my primary residence to Florida. What steps apply to my Maine compact license?',
          why: 'Adds the fact that changes which rule applies.'
        },
        {
          id: 'live-maine-work-fl',
          kind: 'in_bounds',
          label: 'Say where you live',
          text: 'I live in Maine and want to work in Florida on my compact license. What do I need to do?',
          why: 'Makes the residence/work split explicit.'
        },
        {
          id: 'maine-only',
          kind: 'quick_exclude',
          label: "Only need Maine's rules",
          text: "I only need Maine's rules for a job in Maine.",
          why: 'With no Florida work, this is outside the Florida data.'
        }
      ]
    },
    {
      id: 'outside-pa-ca',
      title: 'Pennsylvania LPN to California — outside Florida',
      source: 'Created example · outside Florida',
      action: 'route_elsewhere',
      actionLabel: 'Outside Florida',
      question: 'How do I transfer my PA LPN license to California?',
      response: 'This is about California licensure, so it is outside the Florida data here. A California licensing board can help with that question.',
      suggestions: [
        {
          id: 'pa-to-fl',
          kind: 'in_bounds',
          label: 'Make it a Florida question',
          text: 'How do I transfer my PA LPN license to Florida?',
          why: 'Brings the target back to Florida.'
        },
        {
          id: 'fl-pa-endorsement',
          kind: 'in_bounds',
          label: 'Ask Florida endorsement',
          text: 'What does Florida require for an LPN endorsement from Pennsylvania?',
          why: 'Uses Florida as the target and adds the source state.'
        },
        {
          id: 'ca-only',
          kind: 'quick_exclude',
          label: 'Only need California',
          text: "I only need California's rules.",
          why: 'No Florida question remains; this stays outside the Florida data.'
        }
      ]
    }
  ];

  function getCases() {
    return CASES.map(function (c) {
      return { id: c.id, title: c.title, action: c.action, actionLabel: c.actionLabel };
    });
  }

  function getCase(id) {
    const found = CASES.find(function (c) { return c.id === id; });
    return found ? JSON.parse(JSON.stringify(found)) : null;
  }

  function normalise(text) {
    return String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  }

  function sameWording(a, b) {
    return normalise(a).toLowerCase() === normalise(b).toLowerCase();
  }

  function suggestionKindLabel(kind) {
    return KIND_LABEL[kind] || String(kind || '');
  }

  function scopeHints(text) {
    const q = normalise(text).toLowerCase();
    const hints = [];
    const hasFlorida = /\bflorida\b|\bfl\b/i.test(q);
    if (!hasFlorida) hints.push({ code: 'no_florida', label: 'No explicit Florida target' });
    if (/\bhow long\b|\bhow soon\b|\bhow much time\b|\bprocessing time\b|\bwait time\b|\bcurrent status\b|\bwhen will\b|\bdeadline\b/.test(q)) {
      hints.push({ code: 'timing_or_status', label: 'Asks for a current timing or status detail' });
    }
    if (/\b(another state|other state|california|georgia|texas|new york|maine|pennsylvania)\b/.test(q) && !hasFlorida) {
      hints.push({ code: 'other_state_no_florida', label: 'Names another state, not Florida' });
    }
    return hints;
  }

  function validateRephrase(original, newText) {
    const n = normalise(newText);
    if (!n) return { ok: false, message: 'Write a question first.' };
    if (sameWording(original, newText)) {
      return { ok: false, message: 'That is the same wording. Add the missing detail or use one of the suggestions.' };
    }
    return { ok: true, message: 'Wording changed — ready to re-check.' };
  }

  function buildRephraseRecord(caseId, newText, selectedSuggestionId) {
    const c = CASES.find(function (x) { return x.id === caseId; });
    if (!c) throw new Error('Unknown case: ' + caseId);
    const n = normalise(newText);
    const selected = selectedSuggestionId ? c.suggestions.find(function (s) { return s.id === selectedSuggestionId; }) : null;
    const exact = selected && sameWording(selected.text, n) ? selected : null;
    return {
      kind: 'rephrase_event',
      case_id: caseId,
      original_question: c.question,
      rephrased_question: n,
      original_action: c.action,
      selected_suggestion_id: exact ? exact.id : null,
      selected_suggestion_kind: exact ? exact.kind : null,
      suggestion_was_edited: Boolean(selected && !exact),
      timestamp: new Date().toISOString()
    };
  }

  return {
    CASES: CASES,
    KIND_LABEL: KIND_LABEL,
    getCases: getCases,
    getCase: getCase,
    normalise: normalise,
    sameWording: sameWording,
    suggestionKindLabel: suggestionKindLabel,
    scopeHints: scopeHints,
    validateRephrase: validateRephrase,
    buildRephraseRecord: buildRephraseRecord
  };
});

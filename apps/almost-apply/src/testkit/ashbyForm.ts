import type { ActiveFill } from '../api/activeFill';
import { makeActiveFill } from './specHelpers';

/**
 * Ashby application-form DOM fixture mirroring the live
 * jobs.ashbyhq.com/openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3/application
 * page inspected on 2026-12-21: the form is fetched async after
 * document_idle into div#form > div._jobPostingForm_*, each question is a
 * div._fieldEntry_* holding a <label class="...question-title" for={id}>
 * plus the control. System fields use _systemfield_* ids, custom questions
 * use UUID ids, yes/no questions render as button groups backed by a
 * checkbox input, and the submit control is
 * <button type="submit">Submit Application</button> above a
 * g-recaptcha-response textarea.
 */
export const ASHBY_FORM = `
  <div id="form">
    <div class="_jobPostingForm_1abc2 _jobPostingForm_3def4">
      <div class="_fieldEntry_aaaa1">
        <label class="_heading_bbbb1 ashby-application-form-question-title" for="_systemfield_name">Legal Name</label>
        <input class="_input_cccc1 _input_dddd2 ashby-application-form-input-text" id="_systemfield_name" name="_systemfield_name" type="text">
      </div>
      <div class="_fieldEntry_aaaa2">
        <label class="_heading_bbbb2 ashby-application-form-question-title" for="11111111-2222-3333-4444-555555555501">Preferred Name (if applicable)</label>
        <input class="_input_cccc1 _input_dddd2 ashby-application-form-input-text" id="11111111-2222-3333-4444-555555555501" name="11111111-2222-3333-4444-555555555501" type="text">
      </div>
      <div class="_fieldEntry_aaaa3">
        <label class="_heading_bbbb3 ashby-application-form-question-title" for="_systemfield_email">Email</label>
        <input class="_input_cccc1 _input_dddd2 ashby-application-form-input-text" id="_systemfield_email" name="_systemfield_email" type="email">
      </div>
      <div class="_fieldEntry_aaaa4">
        <label class="_heading_bbbb4 ashby-application-form-question-title" for="_systemfield_resume">Resume</label>
        <input class="_input_cccc1 _input_dddd2 ashby-application-form-input-file" id="_systemfield_resume" name="_systemfield_resume" type="file" accept=".pdf,.doc,.docx">
      </div>
      <div class="_fieldEntry_aaaa5">
        <label class="_heading_bbbb5 ashby-application-form-question-title" for="11111111-2222-3333-4444-555555555502">Phone Number</label>
        <input class="_input_cccc1 _input_dddd2 ashby-application-form-input-text" id="11111111-2222-3333-4444-555555555502" name="11111111-2222-3333-4444-555555555502" type="tel">
      </div>
      <div class="_fieldEntry_aaaa6">
        <label class="_heading_bbbb6 ashby-application-form-question-title" for="11111111-2222-3333-4444-555555555503">LinkedIn Profile</label>
        <input class="_input_cccc1 _input_dddd2 ashby-application-form-input-text" id="11111111-2222-3333-4444-555555555503" name="11111111-2222-3333-4444-555555555503" type="text">
      </div>
      <div class="_fieldEntry_aaaa7">
        <label class="_heading_bbbb7 ashby-application-form-question-title" for="11111111-2222-3333-4444-555555555504">Where are you currently located?</label>
        <input class="_input_cccc1 _input_dddd2 ashby-application-form-input-text" id="11111111-2222-3333-4444-555555555504" name="11111111-2222-3333-4444-555555555504" type="text">
      </div>
      <div class="_fieldEntry_aaaa8">
        <label class="_heading_bbbb8 ashby-application-form-question-title" for="11111111-2222-3333-4444-555555555505">When can you start a new role?</label>
        <input class="_input_cccc1 _input_dddd2 ashby-application-form-input-text" id="11111111-2222-3333-4444-555555555505" name="11111111-2222-3333-4444-555555555505" type="text">
      </div>
      <div class="_fieldEntry_aaaa9">
        <div class="_question_eeee1">Are you authorized to work in the country where this job is located?</div>
        <div class="_container_ffgg1 _yesno_hhhh2 ashby-application-form-input-yesno">
          <button type="button" class="_option_iiii1 ashby-application-form-input-yesno-option" data-option="yes" aria-pressed="false">Yes</button>
          <button type="button" class="_option_iiii1 ashby-application-form-input-yesno-option" data-option="no" aria-pressed="false">No</button>
          <input type="checkbox" id="11111111-2222-3333-4444-555555555506" name="11111111-2222-3333-4444-555555555506">
        </div>
      </div>
      <div class="_fieldEntry_aaaa10">
        <label class="_heading_bbbb10 ashby-application-form-question-title" for="11111111-2222-3333-4444-555555555507">Additional Information</label>
        <textarea class="_input_cccc1 _input_dddd2 ashby-application-form-input-textarea" id="11111111-2222-3333-4444-555555555507" name="11111111-2222-3333-4444-555555555507" rows="4"></textarea>
      </div>
      <div class="_fieldEntry_aaaa11">
        <label class="_heading_bbbb11 ashby-application-form-question-title" for="11111111-2222-3333-4444-555555555508-labeled-checkbox-0">Please certify the information above is true</label>
        <input type="checkbox" id="11111111-2222-3333-4444-555555555508-labeled-checkbox-0" name="11111111-2222-3333-4444-555555555508" value="true">
      </div>
    </div>
    <div class="_captchaContainer_jjjj1">
      <textarea id="g-recaptcha-response" name="g-recaptcha-response" class="g-recaptcha-response"></textarea>
    </div>
    <button class="_button_kkkk1 _button_llll2" type="submit">Submit Application</button>
  </div>`;

const ASHBY_APPLY_URL =
  'https://jobs.ashbyhq.com/openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3/application';

/** ActiveFill both Ashby specs share (driver unit + runBoundedFill e2e). */
export function ashbyActiveFill(): ActiveFill {
  return makeActiveFill({
    runId: 33,
    provider: 'ashby',
    applyUrl: ASHBY_APPLY_URL,
    slots: {
      full_name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+5511999999999',
      linkedin: 'https://www.linkedin.com/in/ada',
    },
  });
}

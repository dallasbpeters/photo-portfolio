/**
 * The printed page the sign-in animation ends on: a chapter page set as it
 * would be printed. Old-style figures, real small caps, justified and
 * hyphenated text, an indented second paragraph, a footnote under a short
 * rule. Generic text: the sign-in page is public.
 */
export function ProcessSheet({
  variant,
}: {
  /**
   * The page in two layers, laid out the same: "rules" is the paper's lines
   * with the type held back; "type" is the words alone, shown through the
   * animation's windows.
   */
  variant: "rules" | "type";
}) {
  return (
    <div className={`process-sheet process-sheet--${variant}`} lang="en-GB">
      <header className="process-sheet__running">
        <span>Chapter 4 · Results</span>
        <span>47</span>
      </header>
      <h3 className="process-sheet__title">
        Early mobilisation and functional recovery after hip fracture
      </h3>
      <p className="process-sheet__byline">
        A. Morgan, R. Okafor and J. Lindqvist
      </p>
      <h4 className="process-sheet__section">4.2 Recovery at twelve weeks</h4>
      <p className="process-sheet__text">
        Of the 412 patients enrolled, 386 completed follow-up at twelve weeks.
        Patients mobilised within 24&nbsp;hours walked independently a median of
        6&nbsp;days sooner than those mobilised later (95% CI 3–9;
        Table&nbsp;4.2), and fewer were readmitted within 30&nbsp;days (8.1%
        against 13.4%).<sup>1</sup> The difference held after adjustment for
        age, frailty and fracture type.
      </p>
      <p className="process-sheet__text">
        These findings agree with earlier trials in smaller cohorts
        <sup>2,3</sup> and suggest that the timing of the first walk, more than
        its distance, predicts how well a patient recovers.
      </p>
      <figure className="process-sheet__table">
        <figcaption>
          <span className="process-sheet__label">Table 4.2</span> Recovery at
          twelve weeks, by time to first mobilisation
        </figcaption>
        <table>
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">≤ 24 h</th>
              <th scope="col">&gt; 24 h</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Patients</th>
              <td>204</td>
              <td>182</td>
            </tr>
            <tr>
              <th scope="row">Days to walking</th>
              <td>11</td>
              <td>17</td>
            </tr>
            <tr>
              <th scope="row">Readmitted (%)</th>
              <td>8.1</td>
              <td>13.4</td>
            </tr>
          </tbody>
        </table>
      </figure>
      <footer className="process-sheet__notes">
        <p>
          <sup>1</sup> Adjusted hazard ratio 0.71 (0.58–0.87); see Appendix C.
        </p>
      </footer>
    </div>
  );
}

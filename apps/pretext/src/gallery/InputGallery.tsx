import { useState } from "react";
import { INPUT_VARIANTS, Input } from "../kit/Input";
import "./FormGallery.css";

const LABELS = {
  email: "Email",
  password: "Password",
  search: "Search",
  "text-field": "Text field",
} as const;

/** Every Input variant, plus labelled, described, invalid and disabled states. */
export function InputGallery() {
  const [search, setSearch] = useState("");

  return (
    <section aria-labelledby="input-gallery-title" className="form-gallery">
      <h2 className="form-gallery__title" id="input-gallery-title">
        Input
      </h2>

      <ul className="form-gallery__grid">
        {INPUT_VARIANTS.map((variant) => (
          <li className="form-gallery__cell" key={variant}>
            <Input label={LABELS[variant]} variant={variant} />
            <span className="form-gallery__label">variant="{variant}"</span>
          </li>
        ))}
      </ul>

      <ul className="form-gallery__grid">
        <li className="form-gallery__cell">
          <Input
            label="Search projects"
            onValueChange={setSearch}
            placeholder="Search projects"
            value={search}
            variant="search"
          />
          <span className="form-gallery__label">
            search, controlled: "{search}"
          </span>
        </li>
        <li className="form-gallery__cell">
          <Input
            description="We'll send the sign-in link here."
            label="Work email"
            showLabel
            variant="email"
          />
          <span className="form-gallery__label">
            email, showLabel + description
          </span>
        </li>
        <li className="form-gallery__cell">
          <Input
            defaultValue="short"
            error="Use at least 12 characters."
            label="Password"
            showLabel
            variant="password"
          />
          <span className="form-gallery__label">password, error</span>
        </li>
        <li className="form-gallery__cell">
          <Input
            disabled
            label="Study title"
            placeholder="Study title"
            showLabel
            variant="text-field"
          />
          <span className="form-gallery__label">text-field, disabled</span>
        </li>
        <li className="form-gallery__cell">
          <Input
            label="Enrolment"
            placeholder="0"
            type="number"
            variant="text-field"
          />
          <span className="form-gallery__label">text-field, type="number"</span>
        </li>
        <li className="form-gallery__cell">
          <Input icon={false} label="Search, no icon" variant="search" />
          <span className="form-gallery__label">search, icon=false</span>
        </li>
      </ul>
    </section>
  );
}

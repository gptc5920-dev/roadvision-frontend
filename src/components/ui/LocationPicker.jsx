import { lazy, Suspense, useId } from "react";
import { LoadingBlock } from "./Feedback";

const LocationMap = lazy(() =>
  import("./LocationMap").then((module) => ({ default: module.LocationMap })),
);

export function LocationPicker({ value, onChange, disabled = false }) {
  const description = useId();
  return (
    <fieldset className="location-picker span-2" disabled={disabled}>
      <legend>Report location</legend>
      <p id={description}>
        Click the map or drag the pin to select a location. You can also pan the
        map and choose Use map center.
      </p>
      <Suspense fallback={<LoadingBlock label="Loading location map" />}>
        <LocationMap
          value={value}
          onChange={onChange}
          disabled={disabled}
          descriptionId={description}
        />
      </Suspense>
      <input type="hidden" name="lat" value={value?.lat ?? ""} />
      <input type="hidden" name="lng" value={value?.lng ?? ""} />
      <p className="location-picker__status" role="status">
        {value
          ? "Location selected. Move the pin to adjust it."
          : "Choose a location before saving the report."}
      </p>
    </fieldset>
  );
}

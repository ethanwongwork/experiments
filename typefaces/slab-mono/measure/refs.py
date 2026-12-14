"""Reference font paths. Fonts are read in place; none is copied into the repo."""
import os
H = os.path.expanduser("~")
PP = H + "/Downloads/the-pangram-pangram-font-starter-pack-explore-pitch_-explore-pitch_15ebb129ca243d31/PPF Fonts - v.7.9/Kyoto/otf/"
ST = H + "/Downloads/otf-trial/TRIAL-Stringer-"
REFS = {
    "Kyoto Thin": PP + "PPKyoto-Thin.otf",
    "Kyoto Light": PP + "PPKyoto-Light.otf",
    "Kyoto Regular": PP + "PPKyoto-Regular.otf",
    "Kyoto Medium": PP + "PPKyoto-Medium.otf",
    "Kyoto Extrabold": PP + "PPKyoto-Extrabold.otf",
    "Kyoto Heavy": PP + "PPKyoto-Heavy.otf",
    "Stringer Thin": ST + "Thin.otf",
    "Stringer Light": ST + "Light.otf",
    "Stringer Regular": ST + "Regular.otf",
    "Stringer Medium": ST + "Medium.otf",
    "Stringer Bold": ST + "Bold.otf",
    "Even Mono Regular": H + "/Downloads/BolditalicStudioTrials/EvenMono/CopyrightBolditalicStudio-EvenMonoRegularTrial.otf",
}
ITALICS = {k: PP + f"PPKyoto-{k}Italic.otf" for k in ["Thin", "Light", "Regular", "Medium", "Extrabold", "Heavy"]}

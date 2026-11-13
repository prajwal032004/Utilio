/** Factors express one named unit in a category's common base.
 * Metric prefixes follow SI; customary lengths use the international foot.
 * References: https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b9
 */
export interface Unit {
  name: string;
  symbol: string;
  factor: number;
  offset?: number;
}
export interface Measure {
  name: string;
  context: string;
  units: Unit[];
}
type UnitRow = [name: string, symbol: string, factor: number, offset?: number];
const measures: Measure[] = [];
function measure(name: string, context: string, ...units: UnitRow[]) {
  measures.push({
    name,
    context,
    units: units.map(([name, symbol, factor, offset]) => ({
      name,
      symbol,
      factor,
      offset,
    })),
  });
}
const inch = 0.0254;
const foot = 12 * inch;
const mile = 5280 * foot;
const pound = 0.45359237;
const gallon = 231 * inch ** 3;
const gravity = 9.80665;
const lbf = pound * gravity;
const psi = lbf / inch ** 2;
const btu = 1055.05585262;
const arc = Math.PI / 180;
measure(
  "Length",
  "Compare measurements on drawings, site plans and product specifications.",
  ["Meters", "m", 1],
  ["Centimeters", "cm", 0.01],
  ["Millimeters", "mm", 0.001],
  ["Inches", "in", inch],
  ["Feet", "ft", foot],
  ["Yards", "yd", 3 * foot],
  ["Kilometers", "km", 1000],
  ["Miles", "mi", mile],
);
measure(
  "Microscopy",
  "Express a microscopic feature size in the units used by your instrument.",
  ["Nanometers", "nm", 1e-9],
  ["Micrometers", "µm", 1e-6],
  ["Angstroms", "Å", 1e-10],
  ["Picometers", "pm", 1e-12],
);
measure(
  "Astronomical distance",
  "Compare distances between stars or across a planetary system.",
  ["Astronomical units", "au", 149597870700],
  ["Light-years", "ly", 299792458 * 31557600],
  ["Parsecs", "pc", (149597870700 * 648000) / Math.PI],
  ["Gigameters", "Gm", 1e9],
);
measure(
  "Area",
  "Compare floor areas, land parcels and drawing measurements.",
  ["Square meters", "m²", 1],
  ["Square feet", "ft²", foot ** 2],
  ["Acres", "ac", 43560 * foot ** 2],
  ["Hectares", "ha", 10000],
  ["Square kilometers", "km²", 1e6],
  ["Square miles", "mi²", mile ** 2],
);
measure(
  "Volume",
  "Translate container capacity or solid volume between systems.",
  ["Liters", "L", 0.001],
  ["Milliliters", "mL", 1e-6],
  ["Cubic meters", "m³", 1],
  ["Cubic feet", "ft³", foot ** 3],
  ["Cubic inches", "in³", inch ** 3],
  ["US gallons", "US gal", gallon],
);
measure(
  "Kitchen measures",
  "Scale a recipe using US customary volume measures.",
  ["US cups", "cup", gallon / 16],
  ["US tablespoons", "tbsp", gallon / 256],
  ["US teaspoons", "tsp", gallon / 768],
  ["US fluid ounces", "fl oz", gallon / 128],
  ["US pints", "pt", gallon / 8],
);
measure(
  "Imperial liquids",
  "Read UK imperial liquid measures on historical recipes and containers.",
  ["Imperial gallons", "imp gal", 4.54609],
  ["Imperial pints", "imp pt", 4.54609 / 8],
  ["Imperial fluid ounces", "imp fl oz", 4.54609 / 160],
  ["Imperial quarts", "imp qt", 4.54609 / 4],
);
measure(
  "Mass",
  "Compare weights from shipping labels, recipes and scales.",
  ["Kilograms", "kg", 1],
  ["Grams", "g", 0.001],
  ["Pounds", "lb", pound],
  ["Ounces", "oz", pound / 16],
  ["Stone", "st", 14 * pound],
  ["Metric tonnes", "t", 1000],
);
measure(
  "Precious metals",
  "Convert precious-metal mass using troy and metric units.",
  ["Troy ounces", "oz t", 0.0311034768],
  ["Pennyweights", "dwt", 0.00155517384],
  ["Grains", "gr", 0.00006479891],
  ["Carats", "ct", 0.0002],
);
measure(
  "Duration",
  "Translate elapsed time using fixed-length units.",
  ["Seconds", "s", 1],
  ["Minutes", "min", 60],
  ["Hours", "h", 3600],
  ["Days", "d", 86400],
  ["Weeks", "wk", 604800],
);
measure(
  "Timing precision",
  "Compare timing intervals for sensors, clocks and software traces.",
  ["Milliseconds", "ms", 1e-3],
  ["Microseconds", "µs", 1e-6],
  ["Nanoseconds", "ns", 1e-9],
  ["Picoseconds", "ps", 1e-12],
);
measure(
  "Temperature",
  "Translate a temperature reading between thermometric scales.",
  ["Celsius", "°C", 1, 273.15],
  ["Fahrenheit", "°F", 5 / 9, 273.15 - (32 * 5) / 9],
  ["Kelvin", "K", 1],
  ["Rankine", "°R", 5 / 9],
);
measure(
  "Temperature differences",
  "Translate a change in temperature without an absolute-scale offset.",
  ["Celsius difference", "Δ°C", 1],
  ["Fahrenheit difference", "Δ°F", 5 / 9],
  ["Kelvin difference", "ΔK", 1],
);
measure(
  "Speed",
  "Compare travel, wind and moving-object speeds.",
  ["Meters per second", "m/s", 1],
  ["Kilometers per hour", "km/h", 1 / 3.6],
  ["Miles per hour", "mph", mile / 3600],
  ["Knots", "kn", 1852 / 3600],
  ["Feet per second", "ft/s", foot],
);
measure(
  "Acceleration",
  "Compare acceleration measurements including standard gravity.",
  ["Meters per second squared", "m/s²", 1],
  ["Feet per second squared", "ft/s²", foot],
  ["Standard gravities", "g₀", gravity],
  ["Galileos", "Gal", 0.01],
);
measure(
  "Angles",
  "Convert rotations used in diagrams, navigation and trigonometry.",
  ["Degrees", "°", arc],
  ["Radians", "rad", 1],
  ["Turns", "turn", 2 * Math.PI],
  ["Gradians", "gon", Math.PI / 200],
  ["Arcminutes", "arcmin", arc / 60],
  ["Arcseconds", "arcsec", arc / 3600],
);
measure(
  "Solid angle",
  "Express the angular area seen from a point.",
  ["Steradians", "sr", 1],
  ["Square degrees", "deg²", arc ** 2],
  ["Square arcminutes", "arcmin²", (arc / 60) ** 2],
  ["Spheres", "sphere", 4 * Math.PI],
);
measure(
  "Rotational speed",
  "Translate shaft and motor speeds between rotational conventions.",
  ["Revolutions per minute", "rpm", Math.PI / 30],
  ["Radians per second", "rad/s", 1],
  ["Degrees per second", "°/s", arc],
  ["Revolutions per second", "rev/s", 2 * Math.PI],
);
measure(
  "Angular acceleration",
  "Convert rates of change in rotational speed.",
  ["Radians per second squared", "rad/s²", 1],
  ["Degrees per second squared", "°/s²", arc],
  ["Turns per second squared", "turn/s²", 2 * Math.PI],
  ["RPM per second", "rpm/s", Math.PI / 30],
);
measure(
  "Frequency",
  "Compare oscillator, radio and processor frequencies.",
  ["Hertz", "Hz", 1],
  ["Kilohertz", "kHz", 1e3],
  ["Megahertz", "MHz", 1e6],
  ["Gigahertz", "GHz", 1e9],
  ["Terahertz", "THz", 1e12],
);
measure(
  "Force",
  "Read applied loads in mechanical and structural specifications.",
  ["Newtons", "N", 1],
  ["Kilonewtons", "kN", 1e3],
  ["Pound-force", "lbf", lbf],
  ["Kilogram-force", "kgf", gravity],
  ["Dynes", "dyn", 1e-5],
);
measure(
  "Pressure",
  "Compare pressure readings across gauges and data sheets.",
  ["Pascals", "Pa", 1],
  ["Kilopascals", "kPa", 1000],
  ["Bar", "bar", 1e5],
  ["PSI", "psi", psi],
  ["Atmospheres", "atm", 101325],
  ["Torr", "Torr", 101325 / 760],
);
measure(
  "Energy",
  "Compare work, stored energy and energy consumption.",
  ["Joules", "J", 1],
  ["Kilojoules", "kJ", 1000],
  ["Watt-hours", "Wh", 3600],
  ["Kilowatt-hours", "kWh", 3.6e6],
  ["IT BTU", "Btu IT", btu],
  ["Thermochemical kilocalories", "kcal", 4184],
);
measure(
  "Particle energy",
  "Express particle energies on electronvolt scales.",
  ["Electronvolts", "eV", 1],
  ["Kiloelectronvolts", "keV", 1e3],
  ["Megaelectronvolts", "MeV", 1e6],
  ["Gigaelectronvolts", "GeV", 1e9],
);
measure(
  "Power",
  "Compare power ratings of appliances, motors and other equipment.",
  ["Watts", "W", 1],
  ["Kilowatts", "kW", 1000],
  ["Megawatts", "MW", 1e6],
  ["Mechanical horsepower", "hp", 550 * foot * lbf],
  ["IT BTU per hour", "Btu/h", btu / 3600],
);
measure(
  "Torque",
  "Translate twisting moments for fasteners, shafts and motors.",
  ["Newton meters", "N·m", 1],
  ["Pound-force feet", "lbf·ft", lbf * foot],
  ["Pound-force inches", "lbf·in", lbf * inch],
  ["Newton centimeters", "N·cm", 0.01],
);
measure(
  "Momentum",
  "Compare linear momentum in metric and customary systems.",
  ["Kilogram meters per second", "kg·m/s", 1],
  ["Pound feet per second", "lb·ft/s", pound * foot],
  ["Gram centimeters per second", "g·cm/s", 1e-5],
  ["Newton seconds", "N·s", 1],
);
measure(
  "Moment of inertia",
  "Compare rotational inertia values for rigid bodies.",
  ["Kilogram square meters", "kg·m²", 1],
  ["Kilogram square centimeters", "kg·cm²", 1e-4],
  ["Pound square feet", "lb·ft²", pound * foot ** 2],
  ["Gram square centimeters", "g·cm²", 1e-7],
);
measure(
  "Density",
  "Translate density values for material specifications.",
  ["Kilograms per cubic meter", "kg/m³", 1],
  ["Grams per cubic centimeter", "g/cm³", 1000],
  ["Pounds per cubic foot", "lb/ft³", pound / foot ** 3],
  ["Pounds per US gallon", "lb/gal", pound / gallon],
);
measure(
  "Specific volume",
  "Compare volume per unit mass in engineering tables.",
  ["Cubic meters per kilogram", "m³/kg", 1],
  ["Liters per kilogram", "L/kg", 0.001],
  ["Cubic feet per pound", "ft³/lb", foot ** 3 / pound],
  ["Cubic inches per ounce", "in³/oz", inch ** 3 / (pound / 16)],
);
measure(
  "Linear density",
  "Convert the mass per unit length of wires, ropes or textiles.",
  ["Kilograms per meter", "kg/m", 1],
  ["Grams per meter", "g/m", 0.001],
  ["Tex", "tex", 1e-6],
  ["Denier", "den", 0.001 / 9000],
);
measure(
  "Areal density",
  "Compare material mass per area for paper, fabrics and coatings.",
  ["Kilograms per square meter", "kg/m²", 1],
  ["Grams per square meter", "g/m²", 0.001],
  ["Ounces per square yard", "oz/yd²", pound / 16 / (foot * 3) ** 2],
  ["Pounds per square foot", "lb/ft²", pound / foot ** 2],
);
measure(
  "Volume flow",
  "Compare pump and ventilation flow rates.",
  ["Liters per minute", "L/min", 0.001 / 60],
  ["Cubic meters per second", "m³/s", 1],
  ["US gallons per minute", "gpm", gallon / 60],
  ["Cubic feet per minute", "cfm", foot ** 3 / 60],
  ["Cubic meters per hour", "m³/h", 1 / 3600],
);
measure(
  "Mass flow",
  "Translate material throughput for continuous processes.",
  ["Kilograms per second", "kg/s", 1],
  ["Kilograms per hour", "kg/h", 1 / 3600],
  ["Pounds per minute", "lb/min", pound / 60],
  ["Tonnes per hour", "t/h", 1000 / 3600],
);
measure(
  "Dynamic viscosity",
  "Convert resistance-to-flow measurements for fluids.",
  ["Pascal seconds", "Pa·s", 1],
  ["Millipascal seconds", "mPa·s", 0.001],
  ["Poise", "P", 0.1],
  ["Centipoise", "cP", 0.001],
);
measure(
  "Kinematic viscosity",
  "Compare motion-based fluid viscosity measurements.",
  ["Square meters per second", "m²/s", 1],
  ["Square millimeters per second", "mm²/s", 1e-6],
  ["Stokes", "St", 1e-4],
  ["Centistokes", "cSt", 1e-6],
);
measure(
  "Surface tension",
  "Compare interfacial force per unit length.",
  ["Newtons per meter", "N/m", 1],
  ["Millinewtons per meter", "mN/m", 0.001],
  ["Dynes per centimeter", "dyn/cm", 0.001],
  ["Pound-force per foot", "lbf/ft", lbf / foot],
);
measure(
  "Spring stiffness",
  "Compare the load per deflection of linear springs.",
  ["Newtons per millimeter", "N/mm", 1000],
  ["Pound-force per inch", "lbf/in", lbf / inch],
  ["Newtons per centimeter", "N/cm", 100],
  ["Kilogram-force per millimeter", "kgf/mm", gravity * 1000],
);
measure(
  "Section modulus",
  "Convert section modulus from beam and profile tables.",
  ["Cubic millimeters", "mm³", 1e-9],
  ["Cubic centimeters", "cm³", 1e-6],
  ["Cubic inches", "in³", inch ** 3],
  ["Cubic meters", "m³", 1],
);
measure(
  "Second moment of area",
  "Express a section’s geometric bending property in consistent units.",
  ["Millimeters to the fourth", "mm⁴", 1e-12],
  ["Centimeters to the fourth", "cm⁴", 1e-8],
  ["Inches to the fourth", "in⁴", inch ** 4],
  ["Meters to the fourth", "m⁴", 1],
);
measure(
  "Stress and modulus",
  "Compare stress and elastic modulus values from material tables.",
  ["Megapascals", "MPa", 1e6],
  ["Gigapascals", "GPa", 1e9],
  ["KSI", "ksi", 1000 * psi],
  ["Newtons per square centimeter", "N/cm²", 1e4],
);
measure(
  "Heat capacity",
  "Translate the energy needed for a body’s unit temperature change.",
  ["Joules per kelvin", "J/K", 1],
  ["Kilojoules per kelvin", "kJ/K", 1000],
  ["Calories per Celsius degree", "cal/°C", 4.184],
  ["IT BTU per Fahrenheit degree", "Btu/°F", btu * 1.8],
);
measure(
  "Specific heat",
  "Compare material heat capacity per unit mass.",
  ["Joules per kilogram kelvin", "J/(kg·K)", 1],
  ["Kilojoules per kilogram kelvin", "kJ/(kg·K)", 1000],
  ["Calories per gram Celsius degree", "cal/(g·°C)", 4184],
  ["IT BTU per pound Fahrenheit degree", "Btu/(lb·°F)", (btu / pound) * 1.8],
);
measure(
  "Thermal conductivity",
  "Compare the heat conduction properties of materials.",
  ["Watts per meter kelvin", "W/(m·K)", 1],
  ["Watts per centimeter kelvin", "W/(cm·K)", 100],
  ["Milliwatts per meter kelvin", "mW/(m·K)", 0.001],
  [
    "IT BTU per hour foot Fahrenheit degree",
    "Btu/(h·ft·°F)",
    (btu / 3600 / foot) * 1.8,
  ],
);
measure(
  "Thermal resistance",
  "Translate temperature rise per unit heat flow.",
  ["Kelvin per watt", "K/W", 1],
  ["Kelvin per kilowatt", "K/kW", 0.001],
  ["Fahrenheit degrees per watt", "°F/W", 5 / 9],
  ["Fahrenheit degrees hour per IT BTU", "°F·h/Btu", ((5 / 9) * 3600) / btu],
);
measure(
  "Heat flux",
  "Express heat transfer across a surface in consistent units.",
  ["Watts per square meter", "W/m²", 1],
  ["Kilowatts per square meter", "kW/m²", 1000],
  ["Watts per square centimeter", "W/cm²", 1e4],
  ["IT BTU per hour square foot", "Btu/(h·ft²)", btu / 3600 / foot ** 2],
);
measure(
  "Thermal expansion",
  "Compare linear expansion coefficients across temperature scales.",
  ["Per kelvin", "K⁻¹", 1],
  ["PPM per kelvin", "ppm/K", 1e-6],
  ["Per Fahrenheit degree", "°F⁻¹", 1.8],
  ["PPM per Fahrenheit degree", "ppm/°F", 1.8e-6],
);
measure(
  "Heating rate",
  "Translate a rate of temperature change between time scales.",
  ["Celsius degrees per minute", "°C/min", 1 / 60],
  ["Kelvin per second", "K/s", 1],
  ["Fahrenheit degrees per minute", "°F/min", 5 / 9 / 60],
  ["Kelvin per hour", "K/h", 1 / 3600],
);
measure(
  "Specific energy",
  "Compare the energy content per unit mass of materials.",
  ["Joules per kilogram", "J/kg", 1],
  ["Kilojoules per kilogram", "kJ/kg", 1000],
  ["Watt-hours per kilogram", "Wh/kg", 3600],
  ["IT BTU per pound", "Btu/lb", btu / pound],
);
measure(
  "Energy density",
  "Compare stored energy per unit volume.",
  ["Joules per cubic meter", "J/m³", 1],
  ["Megajoules per cubic meter", "MJ/m³", 1e6],
  ["Watt-hours per liter", "Wh/L", 3.6e6],
  ["Kilowatt-hours per liter", "kWh/L", 3.6e9],
);
measure(
  "Electric current",
  "Compare current readings from circuits and instruments.",
  ["Amperes", "A", 1],
  ["Milliamperes", "mA", 0.001],
  ["Microamperes", "µA", 1e-6],
  ["Nanoamperes", "nA", 1e-9],
);
measure(
  "Voltage",
  "Translate potential differences from electronic specifications.",
  ["Volts", "V", 1],
  ["Millivolts", "mV", 0.001],
  ["Microvolts", "µV", 1e-6],
  ["Kilovolts", "kV", 1000],
);
measure(
  "Electrical resistance",
  "Read resistor and instrument values across metric scales.",
  ["Ohms", "Ω", 1],
  ["Kilohms", "kΩ", 1000],
  ["Megohms", "MΩ", 1e6],
  ["Milliohms", "mΩ", 0.001],
);
measure(
  "Conductance",
  "Compare the conductance of components and paths.",
  ["Siemens", "S", 1],
  ["Millisiemens", "mS", 0.001],
  ["Microsiemens", "µS", 1e-6],
  ["Nanosiemens", "nS", 1e-9],
);
measure(
  "Capacitance",
  "Translate capacitance markings and circuit values.",
  ["Farads", "F", 1],
  ["Microfarads", "µF", 1e-6],
  ["Nanofarads", "nF", 1e-9],
  ["Picofarads", "pF", 1e-12],
);
measure(
  "Inductance",
  "Compare coil and filter inductor specifications.",
  ["Henries", "H", 1],
  ["Millihenries", "mH", 0.001],
  ["Microhenries", "µH", 1e-6],
  ["Nanohenries", "nH", 1e-9],
);
measure(
  "Electric charge",
  "Compare charge and rated battery charge capacity.",
  ["Coulombs", "C", 1],
  ["Ampere-hours", "Ah", 3600],
  ["Milliampere-hours", "mAh", 3.6],
  ["Millicoulombs", "mC", 0.001],
);
measure(
  "Electric field",
  "Compare electric field strength across probe readouts.",
  ["Volts per meter", "V/m", 1],
  ["Volts per centimeter", "V/cm", 100],
  ["Kilovolts per meter", "kV/m", 1000],
  ["Kilovolts per centimeter", "kV/cm", 1e5],
);
measure(
  "Current density",
  "Convert current per conducting cross-sectional area.",
  ["Amperes per square meter", "A/m²", 1],
  ["Amperes per square centimeter", "A/cm²", 1e4],
  ["Amperes per square millimeter", "A/mm²", 1e6],
  ["Milliamperes per square centimeter", "mA/cm²", 10],
);
measure(
  "Resistivity",
  "Read material resistivity specifications in consistent units.",
  ["Ohm meters", "Ω·m", 1],
  ["Ohm centimeters", "Ω·cm", 0.01],
  ["Microohm centimeters", "µΩ·cm", 1e-8],
  ["Ohm millimeters", "Ω·mm", 0.001],
);
measure(
  "Conductivity",
  "Compare electrical conductivity values of materials and solutions.",
  ["Siemens per meter", "S/m", 1],
  ["Siemens per centimeter", "S/cm", 100],
  ["Microsiemens per centimeter", "µS/cm", 1e-4],
  ["Millisiemens per centimeter", "mS/cm", 0.1],
);
measure(
  "Magnetic flux",
  "Express magnetic flux in coils and circuit calculations.",
  ["Webers", "Wb", 1],
  ["Milliwebers", "mWb", 0.001],
  ["Microwebers", "µWb", 1e-6],
  ["Maxwells", "Mx", 1e-8],
);
measure(
  "Magnetic flux density",
  "Translate readings from magnetometers and field probes.",
  ["Tesla", "T", 1],
  ["Millitesla", "mT", 0.001],
  ["Microtesla", "µT", 1e-6],
  ["Gauss", "G", 1e-4],
);
measure(
  "Magnetic field strength",
  "Compare magnetic field strength H in different units.",
  ["Amperes per meter", "A/m", 1],
  ["Amperes per centimeter", "A/cm", 100],
  ["Kiloamperes per meter", "kA/m", 1000],
  ["Oersted", "Oe", 1000 / (4 * Math.PI)],
);
measure(
  "Illuminance",
  "Compare light falling on a surface across lighting specifications.",
  ["Lux", "lx", 1],
  ["Kilolux", "klx", 1000],
  ["Foot-candles", "fc", 1 / foot ** 2],
  ["Phot", "ph", 1e4],
);
measure(
  "Luminance",
  "Compare light emitted or reflected per projected area.",
  ["Candelas per square meter", "cd/m²", 1],
  ["Candelas per square centimeter", "cd/cm²", 1e4],
  ["Foot-lamberts", "fL", 1 / (Math.PI * foot ** 2)],
  ["Lamberts", "L", 1e4 / Math.PI],
);
measure(
  "Luminous flux",
  "Express total visible light output across metric scales.",
  ["Lumens", "lm", 1],
  ["Kilolumens", "klm", 1000],
  ["Millilumens", "mlm", 0.001],
);
measure(
  "Luminous intensity",
  "Compare directional visible light output.",
  ["Candelas", "cd", 1],
  ["Millicandelas", "mcd", 0.001],
  ["Kilocandelas", "kcd", 1000],
);
measure(
  "Optical power",
  "Translate the reciprocal focal length of a lens.",
  ["Diopters", "D", 1],
  ["Per centimeter", "cm⁻¹", 100],
  ["Per millimeter", "mm⁻¹", 1000],
  ["Per inch", "in⁻¹", 1 / inch],
);
measure(
  "Amount of substance",
  "Compare quantities of substance on molar scales.",
  ["Moles", "mol", 1],
  ["Millimoles", "mmol", 0.001],
  ["Micromoles", "µmol", 1e-6],
  ["Nanomoles", "nmol", 1e-9],
);
measure(
  "Molar concentration",
  "Convert a solute amount per solution volume.",
  ["Molar", "mol/L", 1],
  ["Millimolar", "mmol/L", 0.001],
  ["Micromolar", "µmol/L", 1e-6],
  ["Nanomolar", "nmol/L", 1e-9],
);
measure(
  "Mass concentration",
  "Convert solute mass per unit volume without assuming liquid density.",
  ["Grams per liter", "g/L", 1],
  ["Milligrams per liter", "mg/L", 0.001],
  ["Micrograms per liter", "µg/L", 1e-6],
  ["Grams per deciliter", "g/dL", 10],
);
measure(
  "Molar energy",
  "Compare energy per mole in chemical data tables.",
  ["Joules per mole", "J/mol", 1],
  ["Kilojoules per mole", "kJ/mol", 1000],
  ["Calories per mole", "cal/mol", 4.184],
  ["Kilocalories per mole", "kcal/mol", 4184],
);
measure(
  "Concentration fractions",
  "Convert ratios using the same numerator and denominator basis.",
  ["Parts per million", "ppm", 1e-6],
  ["Parts per billion", "ppb", 1e-9],
  ["Percent", "%", 0.01],
  ["Per mille", "‰", 0.001],
  ["Fraction", "fraction", 1],
);
measure(
  "Radioactivity",
  "Convert measured decay rates between activity units.",
  ["Becquerels", "Bq", 1],
  ["Kilobecquerels", "kBq", 1e3],
  ["Megabecquerels", "MBq", 1e6],
  ["Curies", "Ci", 3.7e10],
);
measure(
  "Absorbed dose",
  "Translate absorbed energy per mass between dose units.",
  ["Grays", "Gy", 1],
  ["Milligrays", "mGy", 0.001],
  ["Micrograys", "µGy", 1e-6],
  ["Rads", "rad", 0.01],
);
measure(
  "Data storage",
  "Compare decimal storage capacities using powers of 1,000.",
  ["Bytes", "B", 1],
  ["Kilobytes", "kB", 1000],
  ["Megabytes", "MB", 1e6],
  ["Gigabytes", "GB", 1e9],
  ["Terabytes", "TB", 1e12],
  ["Bits", "bit", 1 / 8],
);
measure(
  "Binary storage",
  "Translate memory capacities using IEC powers of 1,024.",
  ["Kibibytes", "KiB", 1024],
  ["Mebibytes", "MiB", 1024 ** 2],
  ["Gibibytes", "GiB", 1024 ** 3],
  ["Tebibytes", "TiB", 1024 ** 4],
  ["Bytes", "B", 1],
);
measure(
  "Data transfer",
  "Compare networking and download rates using decimal prefixes.",
  ["Megabits per second", "Mb/s", 1e6],
  ["Megabytes per second", "MB/s", 8e6],
  ["Kilobits per second", "kb/s", 1000],
  ["Gigabits per second", "Gb/s", 1e9],
  ["Bits per second", "bit/s", 1],
);
measure(
  "Typography",
  "Translate absolute CSS design units at 96 CSS pixels per inch.",
  ["CSS pixels", "px", 1],
  ["Points", "pt", 96 / 72],
  ["Picas", "pc", 16],
  ["CSS inches", "in", 96],
);
measure(
  "Print resolution",
  "Compare image sampling density for print at a fixed physical size.",
  ["Pixels per inch", "ppi", 1 / inch],
  ["Pixels per centimeter", "px/cm", 100],
  ["Pixels per meter", "px/m", 1],
  ["Pixels per millimeter", "px/mm", 1000],
);
measure(
  "Audio sample rates",
  "Translate audio sample clocks across sample-rate scales.",
  ["Samples per second", "Sa/s", 1],
  ["Kilosamples per second", "kSa/s", 1e3],
  ["Megasamples per second", "MSa/s", 1e6],
);
measure(
  "Frame durations",
  "Compare frame counts or elapsed seconds at fixed exact frame rates.",
  ["Frames at 24 fps", "frames @24", 1 / 24],
  ["Frames at 25 fps", "frames @25", 1 / 25],
  ["Frames at 30 fps", "frames @30", 1 / 30],
  ["Frames at 60 fps", "frames @60", 1 / 60],
  ["Seconds", "s", 1],
);
measure(
  "Pace",
  "Compare running pace as decimal time per distance.",
  ["Minutes per kilometer", "min/km", 60 / 1000],
  ["Minutes per mile", "min/mi", 60 / mile],
  ["Seconds per kilometer", "s/km", 1 / 1000],
  ["Seconds per 100 meters", "s/100 m", 0.01],
);
measure(
  "Fuel economy",
  "Compare distance traveled per unit fuel volume.",
  ["Kilometers per liter", "km/L", 1],
  ["Miles per US gallon", "mpg US", mile / 1000 / (gallon * 1000)],
  ["Miles per imperial gallon", "mpg imp", mile / 1000 / 4.54609],
);
measure(
  "Fuel consumption",
  "Translate volume of fuel used per unit distance.",
  ["Liters per 100 kilometers", "L/100 km", 1],
  ["Liters per kilometer", "L/km", 100],
  [
    "US gallons per 100 miles",
    "US gal/100 mi",
    (gallon * 1000) / (mile / 1000),
  ],
);
measure(
  "Rainfall rates",
  "Translate precipitation depth over time.",
  ["Millimeters per hour", "mm/h", 1],
  ["Inches per hour", "in/h", inch * 1000],
  ["Millimeters per day", "mm/d", 1 / 24],
  ["Centimeters per hour", "cm/h", 10],
);
export { measures };

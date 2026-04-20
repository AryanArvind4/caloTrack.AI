// ============================================
// CaloTrack AI — Input Validators
// ============================================

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validatePositiveNumber(value: number, fieldName: string): ValidationResult {
  if (isNaN(value) || value <= 0) {
    return { valid: false, error: `${fieldName} must be a positive number` };
  }
  return { valid: true };
}

export function validateWeight(weight: number, fieldName: string = "Weight"): ValidationResult {
  const positive = validatePositiveNumber(weight, fieldName);
  if (!positive.valid) return positive;
  
  if (weight < 20 || weight > 400) {
    return { valid: false, error: `${fieldName} must be between 20 and 400 kg` };
  }
  return { valid: true };
}

export function validateTargetWeight(
  currentWeight: number,
  targetWeight: number
): ValidationResult {
  const weightValid = validateWeight(targetWeight, "Target weight");
  if (!weightValid.valid) return weightValid;
  
  const diff = Math.abs(targetWeight - currentWeight);
  const percentDiff = (diff / currentWeight) * 100;
  
  if (percentDiff > 50) {
    return {
      valid: false,
      error: "Target weight should be within 50% of current weight for realistic goals",
    };
  }
  return { valid: true };
}

export function validateAge(age: number): ValidationResult {
  if (isNaN(age) || !Number.isInteger(age) || age < 10 || age > 120) {
    return { valid: false, error: "Age must be between 10 and 120" };
  }
  return { valid: true };
}

export function validateHeight(height: number): ValidationResult {
  if (isNaN(height) || height < 50 || height > 280) {
    return { valid: false, error: "Height must be between 50 and 280 cm" };
  }
  return { valid: true };
}

export function validateCalories(calories: number): ValidationResult {
  if (isNaN(calories) || calories < 0) {
    return { valid: false, error: "Calories must be 0 or greater" };
  }
  if (calories > 10000) {
    return { valid: false, error: "Calories seem unrealistically high (max 10,000)" };
  }
  return { valid: true };
}

export function validateAmount(amount: number, category: "food" | "drink"): ValidationResult {
  const positive = validatePositiveNumber(amount, "Amount");
  if (!positive.valid) return positive;
  
  const unit = category === "drink" ? "ml" : "g";
  if (amount > 5000) {
    return { valid: false, error: `Amount seems too high (max 5000${unit})` };
  }
  return { valid: true };
}

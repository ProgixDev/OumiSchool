import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z
    .string()
    .min(8, "Le mot de passe doit faire au moins 8 caractères"),
});

export const signUpAccountSchema = z
  .object({
    firstName: z.string().min(2, "Prénom requis (min 2 caract.)"),
    lastName: z.string().min(2, "Nom requis (min 2 caract.)"),
    email: z.string().email("Email invalide"),
    password: z.string().min(8, "Mot de passe requis (min 8 caract.)"),
    confirmPassword: z.string().min(1, "Confirmation requise"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirmPassword"],
  });

export const forgotPasswordStep1Schema = z.object({
  email: z.string().email("Email invalide"),
});

export const forgotPasswordStep3Schema = z
  .object({
    password: z.string().min(8, "Mot de passe requis (min 8 caract.)"),
    confirmPassword: z.string().min(1, "Confirmation requise"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirmPassword"],
  });

export const childSchema = z.object({
  name: z.string().min(2, "Nom requis"),
  grade: z.string().min(1, "Niveau requis"),
  dateOfBirth: z.string().min(1, "Date de naissance requise"),
});

export const tutorPrefsSchema = z.object({
  selectedSubjects: z
    .array(z.string())
    .min(1, "Sélectionnez au moins une matière"),
  hourlyRate: z
    .string()
    .refine((val) => !isNaN(Number(val)) && Number(val) > 0, {
      message: "Tarif invalide",
    }),
});

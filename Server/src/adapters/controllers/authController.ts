import { NextFunction, Request, Response } from "express";
import googleAuthentication from "../../application/use_cases/auth/googleAuthentication";
import { UserEntityType } from "../../application/entities/user";
import tempRegisterAndSendOtp from "../../application/use_cases/auth/register";
import { ERROR } from "../../frameworks/webserver/common/errors";
import optVerifyAndCreateUser from "../../application/use_cases/auth/optVerifyAndCreateUser";
import login from "../../application/use_cases/auth/login";
import config from "../../config";

const authController = (
    authRepositoryInt: any,
    authRepositoryImpl: any,
    otpServiceInt: any,
    otpServices: any,
    authServiceInt: any,
    authServiceImp: any,
    cloudStorageServiceInt: any,
    s3StorageServiceImpl: any
) => {

    const repository = authRepositoryInt(authRepositoryImpl());
    const optService = otpServiceInt(otpServices());
    const authService = authServiceInt(authServiceImp());
    const cloudStorageService = cloudStorageServiceInt(s3StorageServiceImpl());

    // ================= REGISTER =================
    const register = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (req.body.confirm_password !== req.body.password) {
                throw new ERROR.PasswordMismatchError('Confirm password does not match password');
            }

            const userData: UserEntityType = req.body;

            const response = await tempRegisterAndSendOtp(
                userData,
                repository,
                optService,
                authService
            );

            res.status(200).json({
                message: `User temp registered. OTP sent to ${userData.phone_number}`,
                response
            });

        } catch (error) {
            next(error);
        }
    };

    // ================= LOGIN =================
    const passwordLogin = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { phone_number, password } = req.body;

            const response = await login(
                phone_number,
                password,
                repository,
                authService
            );

            res.cookie('jwt', response.token, {
                httpOnly: true,
                secure: config.nodeEnvironment === 'production',
                maxAge: 24 * 60 * 60 * 1000
            });

            res.status(200).json(response.existingUser);

        } catch (error) {
            next(error);
        }
    };

    // ================= OTP VERIFY =================
    const veryOtpAndRegister = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { VerificationSID, phone_number, otp } = req.body;

            const response = await optVerifyAndCreateUser(
                VerificationSID,
                otp,
                phone_number,
                repository,
                optService,
                authService
            );

            res.cookie('jwt', response.token, {
                httpOnly: true,
                secure: config.nodeEnvironment === 'production',
                maxAge: 24 * 60 * 60 * 1000
            });

            res.status(200).json({
                user: response.newUser,
                message: "User created and signed in successfully"
            });

        } catch (error) {
            next(error);
        }
    };

    // ================= GOOGLE AUTH (FIXED) =================
    const googleAuth = async (req: Request, res: Response, next: NextFunction) => {
        try {
            // ✅ FIX: Read token from BODY (NOT params)
            const { token } = req.body;

            if (!token) {
                return res.status(400).json({ message: "Token is required" });
            }

            const response = await googleAuthentication(
                token,
                repository,
                authService,
                cloudStorageService
            );

            // User already exists
            if (response.userData.loggedIn) {

                res.cookie('jwt', response.token, {
                    httpOnly: true,
                    secure: config.nodeEnvironment === 'production',
                    maxAge: 24 * 60 * 60 * 1000
                });

                return res.status(200).json({
                    message: 'User already registered, login successful.',
                    data: response.userData
                });

            } else {
                // New user → needs additional data
                return res.status(202).json({
                    message: 'Please complete profile setup.',
                    data: response.userData
                });
            }

        } catch (error) {
            next(error);
        }
    };

    // ================= LOGOUT =================
    const logOut = async (req: Request, res: Response, next: NextFunction) => {
        try {
            res.clearCookie('jwt');
            res.status(200).json({ message: 'Logout successful' });

        } catch (error) {
            next(error);
        }
    };

    return {
        register,
        googleAuth,
        veryOtpAndRegister,
        passwordLogin,
        logOut
    };
};

export default authController;
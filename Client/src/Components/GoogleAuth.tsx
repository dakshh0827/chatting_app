import { useState } from 'react';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppDispatch } from '../Redux/store';
import { useDispatch } from 'react-redux';
import { changeUserProfile } from '../Redux/userProfileReducer';
import axios from '../Utilities/axios';
import { errorTost } from './Modals/tost';
import { changeLoading } from '../Redux/loadingReducer';

function GoogleAuth() {
    const navigate = useNavigate();
    const location = useLocation();
    const [error, setError] = useState<string | null>(null);
    const dispatch: AppDispatch = useDispatch();

    const clientId = "441961552697-k6qkq6vnbbnqh47n4cfahvsqd9j2opdd.apps.googleusercontent.com";

    const redirectPath = (location.state as { path?: string })?.path || '/';

    const handleLoginSuccess = async (response: any) => {
        try {
            dispatch(changeLoading(true));

            const token = response.credential;

            // ✅ FIXED: POST request with body
            const res = await axios.post('/auth/google-auth', { token });

            const user = res.data.data;

            if (res.status === 200) {
                const userName = user.profile_name;
                const userEmail = user.email;
                const userPhoto = user.profile_image;
                const userPhone = user.phone_number;

                dispatch(changeUserProfile({ userName, userEmail, userPhoto, userPhone }));
                navigate(redirectPath, { replace: true });

            } else if (res.status === 202) {
                navigate('/register/add-profile', { state: user });
            }

        } catch (error) {
            console.log(error);
            errorTost('Google auth failed !');
        } finally {
            dispatch(changeLoading(false));
        }
    };

    const handleLoginFailure = () => {
        console.log('Login failed');
        setError('Failed to log in');
    };

    return (
        <div className='flex items-center justify-center'>
            <GoogleOAuthProvider clientId={clientId}>
                <GoogleLogin
                    onSuccess={handleLoginSuccess}
                    onError={handleLoginFailure}
                    useOneTap
                    text="continue_with"
                    size='large'
                />
            </GoogleOAuthProvider>

            {error && <div>{error}</div>}
        </div>
    );
}

export default GoogleAuth;